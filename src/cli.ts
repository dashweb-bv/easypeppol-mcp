#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { localFiles } from './files.js';
import { createPeppolMcpServer } from './server.js';

const apiKey = process.env.EASYPEPPOL_API_KEY;
if (!apiKey?.trim()) {
  // The other output is only for messages of the protocol.
  console.error(
    'Set the environment variable EASYPEPPOL_API_KEY to an API key. You can create one for free: https://www.budgetinvoice.com/developers/mcp',
  );
  process.exit(1);
}

serveStdio(() =>
  createPeppolMcpServer({
    apiKey,
    baseUrl: process.env.EASYPEPPOL_BASE_URL,
    files: localFiles,
    onError: console.error,
  }),
);
