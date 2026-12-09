# po-order-line-parser

Parse free-text purchase order lines from emails and PDF text extracts into structured rows, normalize units of measure, convert pack sizes, handle Australian and New Zealand GST, catch total mismatches and duplicate lines, and export CSV.

Zero dependencies. ESM for Node 18+.

Browser version: https://aiorderentry.com

## Install

```bash
npm install po-order-line-parser
```

## Usage

```js
import { parsePurchaseOrder, toCsv } from 'po-order-line-parser';

const poText = `
Purchase Order: PO-4410
PO Date: 09/12/2026
12 x ABC-123 Widget 20mm @ $4.50
ABC-456  Valve Kit  2 CTN (1 CTN = 12 EA)  120.00  240.00
Subtotal: $294.00
GST (10%): $29.40
Total: $323.40
`;

const result = parsePurchaseOrder(poText, { gstRate: 0.1 });
console.log(result.poDate, result.reconciliation.balanced);
console.log(toCsv(result.lines));
```

## API

| Export | Purpose |
| --- | --- |
| `parsePurchaseOrder(text, options?)` | Parses a full multi-line PO block (header number, AU date, document GST note, lines, duplicates, and summary reconciliation). |
| `parseOrderLine(rawLine, options?)` | Parses one order line (email `qty x SKU @ price`, tabular columns, or `Qty: ... \| Part: ...` pairs) into `{ customerPartNo, description, qty, uom, unitPrice, lineTotal, gstIncluded, warnings }`. |
| `normalizeUom(rawUom)` | Maps common aliases (`each`, `cartons`, `boxes`, `pkt`, `metres`, `ltrs`, etc.) to `EA`, `CTN`, `BOX`, `PK`, `KG`, `M`, `L`, `ROLL`, `PAIR`, or `SET`. |
| `parsePackRule(rule)` | Parses pack conversion text like `"1 CTN = 12 EA"` or `"12/CTN"` into `{ fromUom, toUom, factor }`. |
| `convertPackQty(qty, uom, rules, opts?)` | Converts quantity and unit price to the target UOM when a matching rule applies. |
| `toExGst(amount, gstRate?)` / `toIncGst(amount, gstRate?)` | Converts prices between GST-inclusive and GST-exclusive amounts (defaults to 10%; pass `0.15` for NZ). |
| `splitGst(amount, { gstIncluded?, gstRate? })` | Splits a figure into `{ exGst, gst, incGst, gstRate }`. |
| `detectGstTreatment(text)` | Detects explicit `inc GST` or `ex GST` phrasing (`true`, `false`, or `null`). |
| `parseAustralianDate(input)` | Parses `DD/MM/YYYY`, `D/M/YY`, written AU dates (`9 Dec 2026`), and ISO dates into `YYYY-MM-DD`, rejecting invalid calendar dates. |
| `detectDuplicateLines(lines)` | Groups repeated lines by part number (or description when no part number exists). |
| `reconcilePurchaseOrder(lines, options?)` | Checks line sums against stated subtotal, GST, and grand total using a configurable cent tolerance (default `0.01`). |
| `toCsv(lines, options?)` | Serializes parsed lines into an RFC 4180 CSV string. |
| `normalizePurchaseOrder({ lines, taxRate })` | Normalizes pre-structured line objects and computes subtotal, tax, and grand total. |

## Limits

- Works on plain text only. Extract text from PDFs or scanned images first before passing lines into this package.
- Does not join descriptions wrapped across multiple physical lines unless pre-merged by the caller.
- Part numbers are identified heuristically as alphanumeric tokens containing both letters and digits; purely alphabetic SKUs need explicit `Part:` labels or column positions.
- Dates written as ambiguous `MM/DD/YYYY` (US format) are interpreted as `DD/MM/YYYY`.

## License

MIT
