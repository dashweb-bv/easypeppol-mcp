import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { FileError, type FileSource } from './files.js';
import { PeppolApi } from './generated/client.js';
import type { ClientOptions } from './generated/http.js';
import type {
  PeppolInvoiceStatusResponseData,
  ReadInvoice,
} from './generated/types.js';
import {
  approvalInput,
  documentInput,
  fileInputs,
  invoiceInput,
  listInput,
  statusInput,
  type Corrections,
  type FileInput,
} from './inputs.js';
import { answer, failed, failure, sorted } from './results.js';

const VERSION = '1.6.0';
const MB = 1024 * 1024;
const PDF_MAX_BYTES = 5 * MB;
const UBL_MAX_BYTES = 20 * MB;
// A client waits a minute at most for an answer, and some wait shorter.
const LONGEST_WAIT_MS = 20_000;
// What a model can still read next to the rest of a conversation.
const UBL_MAX_CHARACTERS = 60_000;

export interface PeppolMcpOptions extends ClientOptions {
  apiKey: string;
  files: FileSource;
  /** Hears of an error that is no answer of the API. */
  onError?: (error: unknown) => void;
}

const instructions = (isTest: boolean) => `\
Sends invoices and credit notes through Peppol, the network for e-invoices, follows them, and gets the ones that the company receives. The company is the one that the API key belongs to, with the details from its settings in Factuur Simpel.

${
  isTest
    ? 'This connection uses a Test key. Invoices go to the own company and never to the customer, and cost nothing.'
    : 'This connection uses a Live key. Invoices go to the real customer, cost money and cannot be taken back.'
}

- send_invoice takes an invoice as details. read_pdf_invoice reads one from a PDF, and approve_pdf_invoice sends it. send_ubl_invoice takes a UBL file.
- An invoice with status "sending" is on its way. get_invoice_status tells whether it was delivered.
- All amounts are in euros. The totals and the VAT are calculated.`;

/** The server for one API key, with the same tools wherever it runs. */
export function createPeppolMcpServer({
  files,
  onError,
  ...options
}: PeppolMcpOptions): McpServer {
  const isTest = options.apiKey.trim().startsWith('fs_test_');
  const mode = isTest ? 'test' : 'live';
  const api = new PeppolApi(options);
  const server = new McpServer(
    {
      name: 'peppol',
      title: 'Peppol',
      version: VERSION,
      websiteUrl: 'https://www.budgetinvoice.com/features/peppol-mcp',
    },
    {
      instructions: instructions(isTest),
      // The tools never change, so a client has no news to listen for.
      capabilities: { tools: { listChanged: false } },
    },
  );

  /** Turns every error into an answer that the model can act on. */
  const run =
    <Input>(tool: (given: Input) => Promise<CallToolResult>) =>
    async (given: Input) => {
      try {
        return await tool(given);
      } catch (error) {
        return failed(error, onError);
      }
    };

  /** The status, after a short wait for as long as it is one of these. */
  async function statusAfter(
    submissionId: string,
    busy: PeppolInvoiceStatusResponseData['status'][],
  ) {
    const end = Date.now() + LONGEST_WAIT_MS;
    for (let pause = 2000; ; pause += 1000) {
      const { data } = await api.getStatus({ submissionId });
      if (!busy.includes(data.status) || Date.now() + pause > end) return data;
      await sleep(pause);
    }
  }

  async function readFile({ path, url, file }: FileInput, maxBytes: number) {
    const location = path ?? file?.download_url ?? url;
    if (!location) throw new FileError('Give the file.');
    const bytes = await files.read(location, maxBytes);
    const name = file?.file_name ?? nameIn(location);
    return { bytes, name };
  }

  const { pdf, ubl } = fileInputs[files.from];
  const _meta =
    files.from === 'url' ? { 'openai/fileParams': ['file'] } : undefined;

  server.registerTool(
    'send_invoice',
    {
      title: 'Send an invoice through Peppol',
      description:
        'Sends one invoice or credit note through Peppol from its details, such as the customer and the lines. The totals, the VAT, the UBL file and a PDF are made from them. The sender is the own company. With a Live key the invoice goes to the customer at once, costs money and cannot be taken back. With a Test key it goes to the own company. Wrong or missing fields are named, and nothing is sent then.',
      inputSchema: invoiceInput,
      annotations: SENDS,
    },
    run(async ({ idempotencyKey, ...given }) => {
      const details = sorted(given);
      const { data } = await api.sendInvoice({
        idempotencyKey: keyOf(idempotencyKey ?? JSON.stringify(details)),
        body: { details },
      });
      return answer({ mode, ...data });
    }),
  );

  server.registerTool(
    'read_pdf_invoice',
    {
      title: 'Read an invoice from a PDF',
      description:
        'Reads one invoice or credit note from a PDF of at most 5 MB and 20 pages, and returns it as data in `review`, with the problems that were found. It sends nothing: approve_pdf_invoice sends it, within 7 days. The sender on the PDF has to be the own company. Reading can contain mistakes. With status "reading" it takes longer, and get_invoice_status returns the result.',
      inputSchema: pdf,
      annotations: { ...CHANGES, openWorldHint: false },
      _meta,
    },
    run(async ({ idempotencyKey, ...given }) => {
      const { bytes, name } = await readFile(given, PDF_MAX_BYTES);
      if (!startsWith(bytes, '%PDF')) throw new FileError('This is no PDF.');
      const filename = PDF_NAME.test(name) ? name : undefined;
      const content = idempotencyKey
        ? [idempotencyKey]
        : [filename ?? '', bytes];
      const { data } = await api.sendPdf({
        idempotencyKey: keyOf(...content),
        body: { pdf: base64(bytes), filename },
      });
      const status = await statusAfter(data.submissionId, ['reading']).catch(
        // get_invoice_status says why, and needs the submissionId of this.
        () => data,
      );
      return answer({ mode, ...status });
    }),
  );

  server.registerTool(
    'approve_pdf_invoice',
    {
      title: 'Approve and send a PDF invoice',
      description:
        'Sends an invoice that read_pdf_invoice read and that has the status "awaiting_approval", with corrections when something was read wrong. With a Live key the invoice goes to the customer at once, costs money and cannot be taken back. With a Test key it goes to the own company. When a problem is left, it is named and nothing is sent.',
      inputSchema: approvalInput,
      annotations: SENDS,
    },
    run(async ({ submissionId, corrections }) => {
      let invoice: ReadInvoice | undefined;
      if (corrections) {
        const { status, review } = await statusAfter(submissionId, ['reading']);
        // An approval without the corrections would send what was read wrong.
        if (!review?.invoice) {
          return failure({
            error: `An invoice with the status "${status}" cannot be corrected, so this did nothing.`,
          });
        }
        invoice = corrected(review.invoice, corrections);
      }
      const { data } = await api.approvePdf({
        submissionId,
        body: { invoice },
      });
      return answer({ mode, ...data });
    }),
  );

  server.registerTool(
    'send_ubl_invoice',
    {
      title: 'Send a UBL invoice through Peppol',
      description:
        'Sends one existing UBL invoice or credit note through Peppol, to the Peppol ID of the recipient in the file. With a Live key it goes to the customer at once, costs money and cannot be taken back. With a Test key it goes to the own company.',
      inputSchema: ubl,
      annotations: SENDS,
      _meta,
    },
    run(async ({ idempotencyKey, xml, ...given }) => {
      const bytes = xml?.trim()
        ? Buffer.from(xml)
        : (await readFile(given, UBL_MAX_BYTES)).bytes;
      const { data } = await api.sendInvoice({
        idempotencyKey: keyOf(idempotencyKey ?? bytes),
        body: { xml: base64(bytes) },
      });
      return answer({ mode, ...data });
    }),
  );

  server.registerTool(
    'get_invoice_status',
    {
      title: 'Get the status of an invoice',
      description:
        'Returns the status of an invoice that was sent or read: "reading", "awaiting_approval", "sending", "delivered", "failed" or "unconfirmed". It waits up to 20 seconds for a result. Delivery often takes less than a minute, but sometimes several minutes. With "unconfirmed" the customer may have the invoice.',
      inputSchema: statusInput,
      annotations: READS,
    },
    run(async ({ submissionId }) => {
      const status = await statusAfter(submissionId, ['reading', 'sending']);
      return answer({ mode, ...status });
    }),
  );

  server.registerTool(
    'list_received_documents',
    {
      title: 'List received invoices',
      description:
        'Lists the invoices and credit notes that the company received through Peppol in the last 30 days, the newest first, with their number and the time they arrived. Free, also with a Live key. get_received_document has the supplier, the total and the lines. Forwarding has to be on under Received in the Peppol & PDF API console.',
      inputSchema: listInput,
      annotations: READS,
    },
    run(async (given) => {
      const list = await api.listReceivedDocuments(given);
      return answer({ mode, ...list });
    }),
  );

  server.registerTool(
    'get_received_document',
    {
      title: 'Get a received invoice',
      description:
        'Returns one received invoice or credit note: the supplier, the dates, the total, links to its PDF and UBL file, and the content of the UBL file, such as the lines. With a Live key the first request for a document costs as much as sending one invoice. After that, and with a Test key, it is free.',
      inputSchema: documentInput,
      annotations: { ...CHANGES, openWorldHint: false },
    },
    run(async ({ documentId }) => {
      const { data } = await api.getReceivedDocument({ documentId });
      const content = await ublText(data.files.ubl.url, options.fetch).catch(
        // The links work too.
        (error) => onError?.(error),
      );
      return content
        ? answer({ mode, ...data }, `The UBL file of the supplier:\n${content}`)
        : answer({ mode, ...data });
    }),
  );

  return server;
}

const READS = { readOnlyHint: true, openWorldHint: false };
/** Changes something, and nothing outside the own account. */
const CHANGES = { readOnlyHint: false, destructiveHint: false };
/** An invoice that was sent cannot be taken back. */
const SENDS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
};

// The names that the API takes.
const PDF_NAME = /^[^\\/\t\n\r]{1,100}\.pdf$/i;

/** The last part of a path or address. */
function nameIn(location: string): string {
  const path = URL.canParse(location) ? new URL(location).pathname : location;
  return path.split(/[\\/]/).at(-1) ?? '';
}

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

const startsWith = (bytes: Uint8Array, text: string) =>
  Buffer.from(bytes.subarray(0, 1024)).includes(text);

/** The same for the same content, so that a repeated call sends nothing. */
function keyOf(...content: (string | Uint8Array)[]): string {
  const hash = createHash('sha256');
  for (const part of content) hash.update(part);
  return `mcp-${hash.digest('hex')}`;
}

// The API wants every field, with null for what is unknown.
const UNKNOWN_LINE = {
  quantity: null,
  unitPrice: null,
  discountPercent: null,
  vatRate: null,
  amount: null,
};
const UNKNOWN_VAT = { rate: null, base: null, amount: null };

/** The invoice as it was read, with the corrections in it. */
const corrected = (
  invoice: ReadInvoice,
  { customer, lines, vat, ...fields }: Corrections,
): ReadInvoice => ({
  ...invoice,
  ...fields,
  customer: { ...invoice.customer, ...customer },
  lines: lines?.map((line) => ({ ...UNKNOWN_LINE, ...line })) ?? invoice.lines,
  vat: vat?.map((rate) => ({ ...UNKNOWN_VAT, ...rate })) ?? invoice.vat,
});

/** The UBL file as text, without the files in it. */
async function ublText(
  url: string,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`The UBL file gave ${response.status}`);
  const text = (await response.text()).replace(
    /(<(?:\w+:)?EmbeddedDocumentBinaryObject\b[^>]*>)[^<]*/g,
    '$1',
  );
  return text.length > UBL_MAX_CHARACTERS
    ? `${text.slice(0, UBL_MAX_CHARACTERS)}\n(The rest is left out.)`
    : text;
}
