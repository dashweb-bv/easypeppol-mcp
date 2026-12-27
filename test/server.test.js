// Starts the server as a client does and calls its tools, against a stand-in
// for the API on this computer.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const submissionId = 'bd9f47f3-7bc4-4760-a1dc-8c33df6496f3';
const invoice = {
  number: 'ABCD.0001',
  issueDate: '2027-01-15',
  dueDate: '2027-01-29',
  iban: 'NL91ABNA0417164300',
  customer: {
    name: 'Klant A',
    street: 'Parklaan 45',
    zip: '3561 LM',
    city: 'Utrecht',
    country: 'NL',
    companyNumber: '00844444',
  },
  lines: [{ description: 'Advies', quantity: 2, unitPrice: 50, vatRate: 21 }],
};

let folder;
let api;
let client;
/** The requests that the API got, and what it answers to each path. */
let requests;
let answers;

const url = () => `http://127.0.0.1:${api.address().port}`;

async function connect(env) {
  const connected = new Client({ name: 'test', version: '1.0.0' });
  await connected.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [cli],
      env: { EASYPEPPOL_BASE_URL: url(), ...env },
      stderr: 'ignore',
    }),
  );
  return connected;
}

/** The answer of a tool: its JSON, and the texts after that. */
async function call(name, given = {}, by = client) {
  const { content, isError = false } = await by.callTool({
    name,
    arguments: given,
  });
  const [first, ...more] = content.map(({ text }) => text);
  let data = first;
  try {
    data = JSON.parse(first);
  } catch {
    // The text of an error in the input.
  }
  return { isError, data, more };
}

before(async () => {
  folder = mkdtempSync(path.join(tmpdir(), 'easypeppol-mcp-'));
  api = createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    const { method, headers } = request;
    requests.push({
      call: `${method} ${request.url}`,
      headers,
      body: body && JSON.parse(body),
    });
    const [status, answer] = answers[`${method} ${request.url}`] ?? [404, {}];
    response.writeHead(status, { 'x-request-id': 'request-1' });
    response.end(typeof answer === 'string' ? answer : JSON.stringify(answer));
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  client = await connect({ EASYPEPPOL_API_KEY: 'fs_test_key' });
});
after(async () => {
  await client?.close();
  api.close();
  rmSync(folder, { recursive: true, force: true });
});
beforeEach(() => {
  requests = [];
  answers = {};
});

const file = (name, content) => {
  const location = path.join(folder, name);
  writeFileSync(location, content);
  return location;
};

test('says what each tool does and whether it changes something', async () => {
  const { tools } = await client.listTools();
  const kinds = Object.fromEntries(
    tools.map(({ name, annotations }) => [
      name,
      annotations.readOnlyHint
        ? 'reads'
        : annotations.destructiveHint
          ? 'sends'
          : 'changes',
    ]),
  );
  assert.deepEqual(kinds, {
    send_invoice: 'sends',
    read_pdf_invoice: 'changes',
    approve_pdf_invoice: 'sends',
    send_ubl_invoice: 'sends',
    get_invoice_status: 'reads',
    list_received_documents: 'reads',
    get_received_document: 'changes',
  });
  for (const { title, description, annotations, inputSchema } of tools) {
    assert.ok(title && description.length > 80);
    assert.equal(typeof annotations.openWorldHint, 'boolean');
    // What not every model takes in a schema.
    assert.doesNotMatch(
      JSON.stringify(inputSchema),
      /"(\$ref|allOf|anyOf|oneOf|nullable|format)":/,
    );
  }
});

test('tells the model whether the key is for Test or Live', async () => {
  assert.match(client.getInstructions(), /uses a Test key/);
  const live = await connect({ EASYPEPPOL_API_KEY: 'fs_live_key' });
  assert.match(live.getInstructions(), /uses a Live key/);
  await live.close();
});

test('sends an invoice once, however the model writes it', async () => {
  answers['POST /v1/peppol/invoice'] = [
    200,
    { data: { submissionId, success: true, status: 'sending' } },
  ];
  const sent = await call('send_invoice', invoice);
  assert.deepEqual(sent, {
    isError: false,
    data: { mode: 'test', submissionId, success: true, status: 'sending' },
    more: [],
  });
  // The fields in another order, and null for one that it leaves out.
  const { number, ...others } = invoice;
  await call('send_invoice', { ...others, note: null, number });
  await call('send_invoice', { ...invoice, number: 'ABCD.0002' });
  await call('send_invoice', { ...invoice, idempotencyKey: 'try again é' });

  const [first, second, third, fourth] = requests.map(({ body, headers }) => ({
    key: headers['idempotency-key'],
    body: JSON.stringify(body),
  }));
  assert.deepEqual(second, first);
  assert.deepEqual(JSON.parse(first.body), { details: invoice });
  assert.notEqual(third.key, first.key);
  assert.notEqual(fourth.key, first.key);
  assert.match(fourth.key, /^[\x21-\x7e]+$/);
  assert.equal(fourth.body, first.body);
  assert.equal(requests[0].headers.authorization, 'Bearer fs_test_key');
  assert.match(requests[0].headers['user-agent'], /^easypeppol-mcp\//);
});

test('names what is wrong with the fields of the tool', async () => {
  const { number: _number, ...without } = invoice;
  const missing = await call('send_invoice', without);
  assert.equal(missing.isError, true);
  assert.match(missing.data, /number/);
  assert.deepEqual(requests, []);

  answers['POST /v1/peppol/invoice'] = [
    400,
    {
      code: 'validation_failed',
      message: 'The request is not valid.',
      errors: [
        {
          field: 'details.lines[0].vatRate',
          message: 'details.lines[0].vatRate must be a rate',
        },
      ],
    },
  ];
  assert.deepEqual(await call('send_invoice', invoice), {
    isError: true,
    data: {
      error: 'The request is not valid.',
      code: 'validation_failed',
      errors: [
        {
          field: 'lines[0].vatRate',
          message: 'lines[0].vatRate must be a rate',
        },
      ],
      requestId: 'request-1',
    },
    more: [],
  });
});

test('says that a call without an answer can be repeated', async () => {
  const offline = await connect({
    EASYPEPPOL_API_KEY: 'fs_test_key',
    EASYPEPPOL_BASE_URL: 'http://127.0.0.1:1',
  });
  const { isError, data } = await call('send_invoice', invoice, offline);
  await offline.close();
  assert.equal(isError, true);
  assert.match(data.error, /never sends an invoice twice/);
});

const read = {
  type: 'invoice',
  number: 'ABCD.0001',
  discountPercent: null,
  supplier: { name: 'Leverancier A' },
  customer: { name: 'Klant A', peppolId: '' },
  lines: [{ description: 'Advies', unit: '', quantity: 1, amount: 50 }],
  vat: [{ rate: 21, base: 50, amount: 10.5 }],
};

test('reads a PDF, and sends it only with the approval', async () => {
  answers['POST /v1/peppol/invoice/pdf'] = [
    200,
    { data: { submissionId, success: true, status: 'reading' } },
  ];
  const status = `GET /v1/peppol/invoice/${submissionId}`;
  const review = { invoice: read, problems: [], canApprove: false };
  answers[status] = [
    200,
    { data: { submissionId, status: 'awaiting_approval', review } },
  ];
  const pdf = file('ABCD.0001.pdf', '%PDF-1.7 test');
  const { data } = await call('read_pdf_invoice', { path: pdf });
  assert.equal(data.status, 'awaiting_approval');
  assert.deepEqual(data.review, review);
  assert.deepEqual(requests[0].body, {
    pdf: Buffer.from('%PDF-1.7 test').toString('base64'),
    filename: 'ABCD.0001.pdf',
  });

  const approve = `POST /v1/peppol/invoice/${submissionId}/approve`;
  answers[approve] = [
    200,
    { data: { submissionId, success: true, status: 'sending' } },
  ];
  requests = [];
  await call('approve_pdf_invoice', { submissionId });
  assert.deepEqual(requests, [
    { call: approve, headers: requests[0].headers, body: {} },
  ]);

  requests = [];
  await call('approve_pdf_invoice', {
    submissionId,
    corrections: {
      // Null for what a model leaves out, which stays as it was read.
      number: null,
      vat: null,
      customer: { name: null, peppolId: '0106:00844444' },
      lines: [
        { description: 'Advies', unit: 'uur', quantity: 2, amount: null },
      ],
      discountPercent: 10,
    },
  });
  assert.deepEqual(requests[1].body.invoice, {
    ...read,
    discountPercent: 10,
    customer: { name: 'Klant A', peppolId: '0106:00844444' },
    lines: [
      {
        description: 'Advies',
        unit: 'uur',
        quantity: 2,
        unitPrice: null,
        discountPercent: null,
        vatRate: null,
        amount: null,
      },
    ],
  });
});

test('never approves an invoice without the corrections', async () => {
  const status = `GET /v1/peppol/invoice/${submissionId}`;
  answers[status] = [200, { data: { submissionId, status: 'sending' } }];
  const { isError, data } = await call('approve_pdf_invoice', {
    submissionId,
    corrections: { number: 'ABCD.0002' },
  });
  assert.equal(isError, true);
  assert.match(data.error, /"sending" cannot be corrected/);
  assert.deepEqual(
    requests.map((request) => request.call),
    [status],
  );
});

test('gives the ID of a PDF that it may not follow', async () => {
  const sent = { submissionId, success: true, status: 'reading' };
  answers['POST /v1/peppol/invoice/pdf'] = [200, { data: sent }];
  answers[`GET /v1/peppol/invoice/${submissionId}`] = [
    403,
    { code: 'insufficient_permission', message: 'No permission peppol.read.' },
  ];
  const { isError, data } = await call('read_pdf_invoice', {
    path: file('ABCD.0003.pdf', '%PDF-1.7 test'),
  });
  assert.equal(isError, false);
  assert.deepEqual(data, { mode: 'test', ...sent });
});

test('names an ID that is none', async () => {
  for (const [tool, given] of [
    ['get_invoice_status', { submissionId: 'ABCD 0001' }],
    ['approve_pdf_invoice', { submissionId: '../x' }],
    ['get_received_document', { documentId: '' }],
  ]) {
    const { isError, data } = await call(tool, given);
    assert.equal(isError, true);
    assert.match(data, /pattern/);
  }
  assert.deepEqual(requests, []);
});

test('sends only a PDF or XML file of this computer', async () => {
  const key = file('key.txt', 'secret');
  const large = file('large.pdf', Buffer.alloc(5 * 1024 * 1024 + 1));
  const other = file('other.pdf', 'secret');
  for (const [given, message] of [
    [key, /Only a \.pdf or \.xml file/],
    ['invoice.pdf', /absolute path/],
    [path.join(folder, 'missing.pdf'), /ENOENT/],
    [large, /larger than 5 MB/],
    [other, /no PDF/],
  ]) {
    const { isError, data } = await call('read_pdf_invoice', { path: given });
    assert.equal(isError, true);
    assert.match(data.error, message);
  }
  assert.deepEqual(requests, []);
});

test('sends UBL from a file and as text', async () => {
  answers['POST /v1/peppol/invoice'] = [
    200,
    { data: { submissionId, success: true, status: 'sending' } },
  ];
  const xml = '<Invoice>Klant A</Invoice>';
  await call('send_ubl_invoice', { xml });
  await call('send_ubl_invoice', { path: file('invoice.xml', xml) });
  const [text, fromFile] = requests;
  assert.deepEqual(text.body, { xml: Buffer.from(xml).toString('base64') });
  assert.deepEqual(fromFile.body, text.body);
  assert.equal(
    fromFile.headers['idempotency-key'],
    text.headers['idempotency-key'],
  );
  const nothing = await call('send_ubl_invoice', {});
  assert.match(nothing.data.error, /Give the file/);
});

test('waits for the result of an invoice that is on its way', async () => {
  const status = `GET /v1/peppol/invoice/${submissionId}`;
  answers[status] = [200, { data: { submissionId, status: 'sending' } }];
  const asked = once(api, 'request');
  const waiting = call('get_invoice_status', { submissionId });
  const [, response] = await asked;
  await once(response, 'finish');
  answers[status] = [200, { data: { submissionId, status: 'delivered' } }];
  assert.equal((await waiting).data.status, 'delivered');
  assert.equal(requests.length, 2);
});

test('gives what was received, without the files in it', async () => {
  answers['GET /v1/peppol/received-documents?fetched=false&limit=5'] = [
    200,
    { data: [{ documentId: 'a' }], nextCursor: null },
  ];
  const { data } = await call('list_received_documents', {
    fetched: false,
    limit: 5,
    cursor: null,
  });
  assert.deepEqual(data, {
    mode: 'test',
    data: [{ documentId: 'a' }],
    nextCursor: null,
  });

  const files = { ubl: { url: `${url()}/ubl` }, pdf: { url: `${url()}/pdf` } };
  answers['GET /v1/peppol/received-documents/a'] = [
    200,
    { data: { documentId: 'a', files } },
  ];
  answers['GET /ubl'] = [
    200,
    '<Invoice><cbc:EmbeddedDocumentBinaryObject mimeCode="application/pdf">JVBERi0=</cbc:EmbeddedDocumentBinaryObject><cbc:ID>ABCD.0001</cbc:ID></Invoice>',
  ];
  const document = await call('get_received_document', { documentId: 'a' });
  assert.deepEqual(document.data.files, files);
  assert.match(document.more[0], /<cbc:ID>ABCD\.0001<\/cbc:ID>/);
  assert.doesNotMatch(document.more[0], /JVBERi0/);

  answers['GET /ubl'] = [500, ''];
  const links = await call('get_received_document', { documentId: 'a' });
  assert.equal(links.isError, false);
  assert.deepEqual(links.more, []);
});

test('does not start without a key', async () => {
  await assert.rejects(connect({ EASYPEPPOL_API_KEY: ' ' }));
});
