// Generated; do not edit.

export const invoiceDetails = {
  "type": "object",
  "properties": {
    "type": {
      "description": "Whether it is an invoice or a credit note. Give all amounts of a credit note as positive amounts.",
      "type": "string",
      "enum": [
        "invoice",
        "credit_note"
      ],
      "default": "invoice"
    },
    "number": {
      "description": "The number of the invoice or credit note. With a Live key you send each number once.",
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "issueDate": {
      "description": "The invoice date. As YYYY-MM-DD.",
      "type": "string"
    },
    "dueDate": {
      "description": "The day on which it has to be paid. Required when there is an amount to pay, unless you collect it with `payment` `direct_debit`. As YYYY-MM-DD.",
      "type": "string"
    },
    "deliveryDate": {
      "description": "The day on which you delivered. Required with `zeroVatReason` `intra_community`. As YYYY-MM-DD.",
      "type": "string"
    },
    "reference": {
      "description": "The order number or other reference of the customer. Peppol asks for one, so without it the customer gets the number of the invoice as the reference. Required for a Dutch government body, whose Peppol ID starts with `0190:`.",
      "type": "string",
      "maxLength": 200
    },
    "creditedInvoice": {
      "description": "The number of the invoice that a credit note is about. Required on a credit note, and only there.",
      "type": "string",
      "maxLength": 100
    },
    "customer": {
      "type": "object",
      "properties": {
        "name": {
          "description": "The name of the company.",
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "street": {
          "description": "The street and house number.",
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "zip": {
          "description": "The postal code. Required from a company in the Netherlands to a customer in the Netherlands.",
          "type": "string",
          "maxLength": 20
        },
        "city": {
          "description": "The city.",
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "country": {
          "description": "The country as an ISO 3166-1 alpha-2 code.",
          "type": "string"
        },
        "companyNumber": {
          "description": "The company registration number: a KVK number or OIN in the Netherlands, an enterprise number in Belgium.",
          "type": "string",
          "maxLength": 30
        },
        "vatNumber": {
          "description": "The VAT number, with its country code. Required with `zeroVatReason` `reverse_charge` or `intra_community`.",
          "type": "string",
          "maxLength": 30
        },
        "peppolId": {
          "description": "The Peppol ID that the invoice goes to, as the scheme and the number. Left out, it is the one that `companyNumber` or `vatNumber` stands for, such as `0106:87654321` for KVK number 87654321.",
          "type": "string",
          "maxLength": 128
        }
      },
      "required": [
        "name",
        "street",
        "city",
        "country"
      ],
      "description": "The company that gets the invoice."
    },
    "lines": {
      "description": "The lines of the invoice. We calculate the totals and VAT.",
      "type": "array",
      "minItems": 1,
      "maxItems": 500,
      "items": {
        "type": "object",
        "properties": {
          "description": {
            "description": "What the line is for. The first row is the name of the item, the rows below it are its description.",
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "quantity": {
            "description": "The quantity. Left out, it is 1.",
            "type": "number",
            "minimum": -1000000,
            "maximum": 1000000
          },
          "unit": {
            "description": "UN/ECE code of the unit, such as `HUR` for an hour, or null for no unit",
            "type": "string",
            "enum": [
              "HUR",
              "DAY",
              "WEE",
              "MON",
              "ANN",
              "H87",
              "KMT",
              "MTR",
              "MTK",
              "MTQ",
              "KGM",
              "LTR"
            ]
          },
          "unitPrice": {
            "description": "The price of one unit in euros, before the discount of the line. Negative on a line that takes an amount off, such as a deposit that you invoiced before.",
            "type": "number",
            "minimum": -1000000,
            "maximum": 1000000
          },
          "vatRate": {
            "description": "The VAT rate, as a percentage. With 0, `zeroVatReason` says why.",
            "type": "number",
            "minimum": 0,
            "maximum": 100
          },
          "discountPercent": {
            "description": "A discount on this line, as a percentage.",
            "type": "number",
            "minimum": 0,
            "maximum": 100
          },
          "discountAmount": {
            "description": "A discount on this line, as an amount instead of a percentage. It includes VAT when the prices do.",
            "type": "number",
            "minimum": 0,
            "maximum": 1000000000
          }
        },
        "required": [
          "description",
          "unitPrice",
          "vatRate"
        ]
      }
    },
    "pricesIncludeVat": {
      "description": "Whether the prices and discount amounts include VAT. Left out, they do not.",
      "type": "boolean"
    },
    "discountPercent": {
      "description": "A discount on the whole invoice, as a percentage.",
      "type": "number",
      "minimum": 0,
      "maximum": 100
    },
    "discountAmount": {
      "description": "A discount on the whole invoice, as an amount instead of a percentage. It includes VAT when the prices do.",
      "type": "number",
      "minimum": 0,
      "maximum": 1000000000
    },
    "zeroVatReason": {
      "description": "Why the lines with `vatRate` 0 have no VAT. Required when there is such a line. `reverse_charge`: the customer pays the VAT. `intra_community`: goods to a company in another EU country. `export`: goods to a country outside the EU. `exempt`: what you sell is exempt, or your company uses a small business scheme. `zero_rate`: the rate is 0%.",
      "type": "string",
      "enum": [
        "reverse_charge",
        "intra_community",
        "export",
        "exempt",
        "zero_rate"
      ]
    },
    "zeroVatText": {
      "description": "The sentence on the invoice that says why there is no VAT, such as the article of the law. Left out, we use the usual one for `zeroVatReason`. Not with `zero_rate`, which has none.",
      "type": "string",
      "maxLength": 500
    },
    "payment": {
      "description": "How the customer pays: by `transfer` to your `iban`, or by `direct_debit`, when you collect it.",
      "type": "string",
      "enum": [
        "transfer",
        "direct_debit"
      ],
      "default": "transfer"
    },
    "iban": {
      "description": "The IBAN that the customer pays to. Required for a company in the Netherlands when there is an amount to transfer.",
      "type": "string",
      "maxLength": 50
    },
    "paymentReference": {
      "description": "What the customer has to mention with the payment, such as a Belgian structured communication. Left out, it is the number of the invoice. It goes with your `iban`, so not with a direct debit.",
      "type": "string",
      "maxLength": 140
    },
    "paid": {
      "description": "What the customer already paid, including VAT. Only on an invoice.",
      "type": "number",
      "minimum": 0,
      "maximum": 1000000000
    },
    "note": {
      "description": "A text for the customer on the invoice.",
      "type": "string",
      "maxLength": 1000
    },
    "language": {
      "description": "The language of the PDF that we make and of the standard texts. Left out, it is Dutch for a customer in the Netherlands or Belgium and English for any other.",
      "type": "string",
      "enum": [
        "nl",
        "en"
      ]
    }
  },
  "required": [
    "number",
    "issueDate",
    "customer",
    "lines"
  ]
} as const;

export const readInvoice = {
  "type": "object",
  "properties": {
    "type": {
      "description": "Whether it is an invoice or a credit note. All amounts of a credit note are positive.",
      "type": "string",
      "enum": [
        "invoice",
        "credit_note"
      ]
    },
    "number": {
      "description": "The invoice number.",
      "type": "string",
      "maxLength": 100
    },
    "issueDate": {
      "description": "The invoice date. As YYYY-MM-DD, or empty when unknown.",
      "type": "string"
    },
    "dueDate": {
      "description": "The day on which it has to be paid. As YYYY-MM-DD, or empty when unknown.",
      "type": "string"
    },
    "currency": {
      "description": "The currency as an ISO 4217 code. Only `EUR` can be sent.",
      "type": "string"
    },
    "reference": {
      "description": "The reference or order number of the customer, which Dutch government bodies need.",
      "type": "string",
      "maxLength": 200
    },
    "creditedInvoice": {
      "description": "On a credit note, the number of the invoice that it credits.",
      "type": "string",
      "maxLength": 100
    },
    "supplier": {
      "type": "object",
      "properties": {
        "name": {
          "description": "The name of the company.",
          "type": "string",
          "maxLength": 200
        },
        "street": {
          "description": "The street and house number.",
          "type": "string",
          "maxLength": 200
        },
        "zip": {
          "description": "The postal code.",
          "type": "string",
          "maxLength": 20
        },
        "city": {
          "description": "The city.",
          "type": "string",
          "maxLength": 100
        },
        "country": {
          "description": "The country as an ISO 3166-1 alpha-2 code, or empty when unknown.",
          "type": "string"
        },
        "vatNumber": {
          "description": "The VAT number, with its country code.",
          "type": "string",
          "maxLength": 30
        },
        "companyNumber": {
          "description": "The company registration number, such as a KVK number or a Belgian enterprise number.",
          "type": "string",
          "maxLength": 30
        },
        "peppolId": {
          "description": "The Peppol ID, as the scheme and the number. Empty when unknown.",
          "type": "string",
          "maxLength": 100
        }
      },
      "required": [
        "name",
        "street",
        "zip",
        "city",
        "country",
        "vatNumber",
        "companyNumber",
        "peppolId"
      ],
      "description": "The company that sends the invoice, which has to be your own. It cannot be changed: we use the details of your account."
    },
    "customer": {
      "type": "object",
      "properties": {
        "name": {
          "description": "The name of the company.",
          "type": "string",
          "maxLength": 200
        },
        "street": {
          "description": "The street and house number.",
          "type": "string",
          "maxLength": 200
        },
        "zip": {
          "description": "The postal code.",
          "type": "string",
          "maxLength": 20
        },
        "city": {
          "description": "The city.",
          "type": "string",
          "maxLength": 100
        },
        "country": {
          "description": "The country as an ISO 3166-1 alpha-2 code, or empty when unknown.",
          "type": "string"
        },
        "vatNumber": {
          "description": "The VAT number, with its country code.",
          "type": "string",
          "maxLength": 30
        },
        "companyNumber": {
          "description": "The company registration number, such as a KVK number or a Belgian enterprise number.",
          "type": "string",
          "maxLength": 30
        },
        "peppolId": {
          "description": "The Peppol ID, as the scheme and the number. Empty when unknown.",
          "type": "string",
          "maxLength": 100
        }
      },
      "required": [
        "name",
        "street",
        "zip",
        "city",
        "country",
        "vatNumber",
        "companyNumber",
        "peppolId"
      ],
      "description": "The customer. The invoice goes to its `peppolId`."
    },
    "pricesIncludeVat": {
      "description": "Whether the prices of the lines include VAT.",
      "type": "boolean"
    },
    "lines": {
      "description": "The lines of the invoice.",
      "type": "array",
      "maxItems": 500,
      "items": {
        "type": "object",
        "properties": {
          "description": {
            "description": "What the line is for.",
            "type": "string",
            "maxLength": 2000
          },
          "quantity": {
            "description": "The quantity.",
            "type": "number"
          },
          "unit": {
            "description": "The unit, as the PDF shows it.",
            "type": "string",
            "maxLength": 50
          },
          "unitPrice": {
            "description": "The price of one unit, before the discount of the line.",
            "type": "number"
          },
          "discountPercent": {
            "description": "The discount on this line, as a percentage.",
            "type": "number"
          },
          "vatRate": {
            "description": "The VAT rate, as a percentage.",
            "type": "number"
          },
          "amount": {
            "description": "The amount of the line, after its discount.",
            "type": "number"
          }
        },
        "required": [
          "description",
          "unit"
        ]
      }
    },
    "discountPercent": {
      "description": "A discount on the whole invoice, as a percentage.",
      "type": "number"
    },
    "discountAmount": {
      "description": "A discount on the whole invoice, as an amount.",
      "type": "number"
    },
    "vat": {
      "description": "The VAT for each rate, as the PDF shows it.",
      "type": "array",
      "maxItems": 20,
      "items": {
        "type": "object",
        "properties": {
          "rate": {
            "description": "The VAT rate, as a percentage.",
            "type": "number"
          },
          "base": {
            "description": "The amount that this VAT is calculated on.",
            "type": "number"
          },
          "amount": {
            "description": "The VAT.",
            "type": "number"
          }
        },
        "required": []
      }
    },
    "totalExclVat": {
      "description": "The total without VAT, as the PDF shows it.",
      "type": "number"
    },
    "totalVat": {
      "description": "The VAT, as the PDF shows it.",
      "type": "number"
    },
    "totalInclVat": {
      "description": "The total with VAT, as the PDF shows it. We compare the lines with it.",
      "type": "number"
    },
    "paid": {
      "description": "What the customer already paid.",
      "type": "number"
    },
    "amountDue": {
      "description": "What the customer still has to pay, as the PDF shows it.",
      "type": "number"
    },
    "zeroVatReason": {
      "description": "Why a line has no VAT, or `none`. `intra_community` and `export` cannot be sent from a PDF yet.",
      "type": "string",
      "enum": [
        "none",
        "reverse_charge",
        "intra_community",
        "export",
        "exempt",
        "zero_rate"
      ]
    },
    "zeroVatText": {
      "description": "The sentence on the PDF that says why there is no VAT.",
      "type": "string",
      "maxLength": 500
    },
    "payment": {
      "description": "How the customer pays.",
      "type": "string",
      "enum": [
        "transfer",
        "direct_debit"
      ]
    },
    "iban": {
      "description": "The IBAN that the customer pays to.",
      "type": "string",
      "maxLength": 50
    },
    "paymentReference": {
      "description": "The payment reference. Without one, we use the invoice number.",
      "type": "string",
      "maxLength": 200
    }
  },
  "required": [
    "type",
    "number",
    "issueDate",
    "dueDate",
    "currency",
    "reference",
    "creditedInvoice",
    "supplier",
    "customer",
    "pricesIncludeVat",
    "lines",
    "vat",
    "zeroVatReason",
    "zeroVatText",
    "payment",
    "iban",
    "paymentReference"
  ]
} as const;

export const getStatus = {
  "type": "object",
  "properties": {
    "submissionId": {
      "description": "The `submissionId` that you got when you sent the invoice, a UUID.",
      "type": "string"
    }
  },
  "required": [
    "submissionId"
  ]
} as const;

export const listReceivedDocuments = {
  "type": "object",
  "properties": {
    "fetched": {
      "description": "`false` gives only the documents that your software did not get yet, `true` only the others. Leave it out for all.",
      "type": "boolean"
    },
    "limit": {
      "description": "How many documents to return",
      "type": "integer",
      "default": 25,
      "minimum": 1,
      "maximum": 100
    },
    "cursor": {
      "description": "The `nextCursor` of the previous page. Leave it out for the first page, and keep `fetched` the same on every page.",
      "type": "string"
    }
  },
  "required": []
} as const;

export const getReceivedDocument = {
  "type": "object",
  "properties": {
    "documentId": {
      "description": "The `documentId` of the list or the webhook, a UUID.",
      "type": "string"
    }
  },
  "required": [
    "documentId"
  ]
} as const;
