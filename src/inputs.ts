// What each tool takes, as JSON Schema.
import {
  fromJsonSchema,
  type JsonSchemaType,
  type StandardSchemaWithJSON,
} from '@modelcontextprotocol/server';
import type { FileSource } from './files.js';
import * as api from './generated/tool-inputs.js';
import type * as types from './generated/types.js';
import { withoutNulls } from './results.js';

/** Models write null for a field that they leave out: the tools do not get it. */
function input<T>(schema: object): StandardSchemaWithJSON<T, T> {
  const strict = fromJsonSchema<T>(schema as JsonSchemaType);
  const standard = strict['~standard'];
  return {
    '~standard': {
      ...standard,
      validate: (value) => standard.validate(withoutNulls(value)),
    },
  };
}

const { properties: details, required } = api.invoiceDetails;
const {
  // The API uses the details of the account.
  supplier: _supplier,
  customer: { required: _required, ...customer },
  ...read
} = api.readInvoice.properties;

/** The ID of an invoice or document, which goes in the address of a request. */
const id = (description: string) => ({
  type: 'string',
  pattern: '^[\\w-]+$',
  description,
});

const idempotencyKey = {
  type: 'string',
  minLength: 1,
  maxLength: 255,
  description:
    'Only to send the same invoice again after it failed: any value that was not used before. Left out, a repeated call returns the invoice that was already sent.',
};

export type FileInput = {
  path?: string;
  url?: string;
  file?: { download_url: string; file_name?: string };
};

const fileFields = {
  path: (kind: string) => ({
    path: {
      type: 'string',
      description: `The absolute path of the ${kind} on this computer.`,
    },
  }),
  url: (kind: string) => ({
    file: {
      type: 'object',
      description: `The ${kind}, when the client can attach a file.`,
      properties: {
        download_url: { type: 'string' },
        file_id: { type: 'string' },
        mime_type: { type: 'string' },
        file_name: { type: 'string' },
      },
      required: ['download_url', 'file_id'],
    },
    url: {
      type: 'string',
      description: `The address on the internet, with https, where the ${kind} can be downloaded without signing in.`,
    },
  }),
};

/** The inputs of the tools that take a file, by where the file comes from. */
const withFiles = (from: FileSource['from']) => ({
  pdf: input<FileInput & { idempotencyKey?: string }>({
    type: 'object',
    properties: { ...fileFields[from]('PDF'), idempotencyKey },
    ...(from === 'path' && { required: ['path'] }),
  }),
  ubl: input<FileInput & { xml?: string; idempotencyKey?: string }>({
    type: 'object',
    properties: {
      xml: {
        type: 'string',
        description: 'The UBL invoice or credit note as XML text.',
      },
      ...fileFields[from]('UBL file'),
      idempotencyKey,
    },
  }),
});

export const fileInputs = { path: withFiles('path'), url: withFiles('url') };

export const invoiceInput = input<
  types.PeppolInvoiceDetails & { idempotencyKey?: string }
>({
  type: 'object',
  properties: { ...details, idempotencyKey },
  required,
});

export type Corrections = Partial<
  Omit<types.ReadInvoice, 'supplier' | 'customer'> & {
    customer: Partial<types.ReadInvoice['customer']>;
  }
>;

export const approvalInput = input<{
  submissionId: string;
  corrections?: Corrections;
}>({
  type: 'object',
  properties: {
    submissionId: id('The submissionId that read_pdf_invoice returned.'),
    corrections: {
      type: 'object',
      description:
        'Only the fields that were read wrong or are missing, with their right value, such as 0 for a discount that is not there. `lines` and `vat` replace the whole list. Leave this out when the invoice is right.',
      properties: { ...read, customer },
    },
  },
  required: ['submissionId'],
});

export const statusInput = input<types.GetStatusParams>({
  ...api.getStatus,
  properties: {
    submissionId: id(api.getStatus.properties.submissionId.description),
  },
});
export const listInput = input<types.ListReceivedDocumentsParams>(
  api.listReceivedDocuments,
);
export const documentInput = input<types.GetReceivedDocumentParams>({
  ...api.getReceivedDocument,
  properties: {
    documentId: id(api.getReceivedDocument.properties.documentId.description),
  },
});
