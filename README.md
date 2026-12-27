# easypeppol-mcp

[![npm version](https://img.shields.io/npm/v/easypeppol-mcp.svg)](https://www.npmjs.com/package/easypeppol-mcp)
[![License](https://img.shields.io/npm/l/easypeppol-mcp.svg)](https://opensource.org/license/mit)

MCP server for Peppol: send, follow and receive e-invoices from ChatGPT, Claude, Gemini, Copilot, Cursor and most other apps that support the [Model Context Protocol](https://modelcontextprotocol.io).

- **No access point of your own.** The [Factuur Simpel Peppol API](https://www.budgetinvoice.com/features/peppol-api) checks your invoice, sends it over the Peppol network and follows its status.
- **Free to test.** With Test, the invoice arrives in your own account and never at your customer.
- **With or without UBL.** Give the details, and the API calculates the totals and the VAT and makes the UBL and a PDF. Or send your own UBL, or [a PDF](#files).
- **Nothing is sent twice.** When your app asks to send the same invoice again, it is still sent once.
- **Hosted or on your own computer.** Connect to our server with one address, or start this package.

## Connect to the hosted server

Give your app this address. There is nothing to install and no key to copy: you sign in and choose Test or Live.

```text
https://api.budgetinvoice.com/mcp/peppol
```

| App         | How                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT     | [Plugins](https://chatgpt.com/plugins), then **Add custom MCP server**                                                                                        |
| Claude      | [Connectors](https://claude.ai/customize/connectors), then **Add custom connector**. In Team and Enterprise, an owner adds it under **Organization settings** |
| Claude Code | `claude mcp add --transport http peppol https://api.budgetinvoice.com/mcp/peppol`                                                                             |
| Codex       | `codex mcp add peppol --url https://api.budgetinvoice.com/mcp/peppol`                                                                                         |
| Antigravity | `agy mcp add --type http peppol https://api.budgetinvoice.com/mcp/peppol`                                                                                     |
| Gemini CLI  | `gemini mcp add --transport http peppol https://api.budgetinvoice.com/mcp/peppol`. Free accounts use Antigravity                                              |
| Cursor      | `{ "mcpServers": { "peppol": { "url": "https://api.budgetinvoice.com/mcp/peppol" } } }`                                                                       |

[The steps for each app](https://www.budgetinvoice.com/developers/mcp), also for Copilot Studio, n8n and VS Code.

## Run it on your own computer

Use this package when your app can only start a local server, or to send PDF and UBL files from your own folders. You need Node.js 22.12 or later and an [API key](#before-you-start). Put this in the MCP settings of your app:

```json
{
  "mcpServers": {
    "peppol": {
      "command": "npx",
      "args": ["-y", "easypeppol-mcp"],
      "env": {
        "EASYPEPPOL_API_KEY": "fs_test_..."
      }
    }
  }
}
```

The key decides between Test (`fs_test_`) and Live (`fs_live_`). Never put it in a chat.

## Before you start

1. [Create an account](https://www.budgetinvoice.com/developers/getting-started) and turn on Peppol in its settings.
2. For this package, create a Test key in the Peppol & PDF API console, with the permissions of the tools that you want to use. An app that signs in to the hosted server gets its own key.
3. To send real invoices, activate the Peppol API in the console and top up your balance. Then connect the app again and choose Live, or put a Live key in the settings of this package.

## Tools

| Tool                      | What it does                                                                       | Permission                                         |
| ------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| `send_invoice`            | Sends an invoice or credit note from its details                                   | `peppol.send`                                      |
| `send_ubl_invoice`        | Sends your own UBL file                                                            | `peppol.send`                                      |
| `read_pdf_invoice`        | Reads an invoice from a PDF and says what is wrong. Sends nothing                  | `peppol.send` and `peppol.read`                    |
| `approve_pdf_invoice`     | Approves a PDF that was read, with corrections if needed, and sends it             | `peppol.send`, with corrections also `peppol.read` |
| `get_invoice_status`      | Says whether an invoice is delivered, or why not                                   | `peppol.read`                                      |
| `list_received_documents` | Lists the invoices and credit notes that you received, with the number and the day | `peppol.receive`                                   |
| `get_received_document`   | Gets a received document, with the supplier, the amount, the UBL and a PDF         | `peppol.receive`                                   |

For received documents, first activate the Peppol API and turn on forwarding under Received in the console, also for Test. You get the documents that arrive after that.

## Files

- **On your own computer:** give the full path of a `.pdf` or `.xml` file.
- **With the hosted server:** add the file to the chat in ChatGPT, or give an https link that anyone can download the file from.

A PDF can be 5 MB and 20 pages at most, and a UBL file 20 MB. The API reads the invoice from the PDF, and can make mistakes. So check the details before you approve it.

## Check before you send

You cannot take an e-invoice back. Ask your app to show the invoice first, and check the customer, the amounts and the invoice number. The server says for each tool whether it sends something, so that your app can ask for your permission. Leave that on for the tools that send. Some modes, such as Research in Claude, use tools without asking: turn off the tools that send there.

The server does not know your last invoice number, so give the number yourself.

## Pricing

The server, testing and your Peppol registration are free. With Live you pay for each invoice that you send. You need no plan, and there is no monthly fee and no minimum volume.

| Invoices per year | Price per invoice |
| ----------------- | ----------------- |
| 1 to 3,000        | €0.35             |
| 3,001 to 10,000   | €0.25             |
| 10,001 to 50,000  | €0.18             |
| 50,001 to 250,000 | €0.15             |
| From 250,001      | €0.12             |

All prices exclude VAT and can change, so [check the current prices](https://www.budgetinvoice.com/features/peppol-api#api-pricing-heading). A PDF costs €0.02 extra per invoice. The list of received documents is free. A document that your app gets costs the same as an invoice that you send, once.

## Stop a connection

Delete the key with the name of the app in the Peppol & PDF API console. The app can do nothing from then on.

## Build your own integration

Do you send invoices from your own software? Then use the [Peppol API](https://www.budgetinvoice.com/developers) or `easypeppol` for [Node.js](https://www.npmjs.com/package/easypeppol), [Python](https://pypi.org/project/easypeppol/), [PHP](https://packagist.org/packages/easypeppol/easypeppol) or [.NET](https://www.nuget.org/packages/EasyPeppol).

## Support

Read [the documentation of the MCP server](https://www.budgetinvoice.com/developers/mcp). Does it not do what it should? [Open an issue](https://github.com/dashweb-bv/easypeppol-mcp/issues), without an API key or an invoice in it. For your account and your invoices, [ask us](https://www.budgetinvoice.com/support).

This package is made by Dashweb B.V., the company behind Factuur Simpel, and not by OpenPeppol.

[MIT license](https://opensource.org/license/mit)
