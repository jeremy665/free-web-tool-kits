import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_UOMS,
  normalizeUom,
  parsePackRule,
  convertPackQty,
  toExGst,
  toIncGst,
  splitGst,
  detectGstTreatment,
  parseAustralianDate,
  parseOrderLine,
  detectDuplicateLines,
  reconcilePurchaseOrder,
  parsePurchaseOrder,
  toCsv,
  normalizePurchaseOrder,
} from './index.js';

test('parses qty x SKU @ price email format', () => {
  const line = parseOrderLine('12 x ABC-123 Widget 20mm @ $4.50');
  assert.ok(line);
  assert.equal(line.customerPartNo, 'ABC-123');
  assert.equal(line.description, 'Widget 20mm');
  assert.equal(line.qty, 12);
  assert.equal(line.uom, 'EA');
  assert.equal(line.unitPrice, 4.5);
  assert.equal(line.lineTotal, 54);
  assert.equal(line.gstIncluded, false);
  assert.deepEqual(line.warnings, []);
});

test('parses tabular multi-space PDF row with UOM and stated total', () => {
  const line = parseOrderLine('ABC-123  Widget  10 CTN  45.00  450.00');
  assert.ok(line);
  assert.equal(line.customerPartNo, 'ABC-123');
  assert.equal(line.description, 'Widget');
  assert.equal(line.qty, 10);
  assert.equal(line.uom, 'CTN');
  assert.equal(line.unitPrice, 45);
  assert.equal(line.lineTotal, 450);
  assert.equal(line.statedLineTotal, 450);
  assert.deepEqual(line.warnings, []);
});

test('parses key-value pipe-delimited line with inc GST', () => {
  const line = parseOrderLine('Qty: 3 | Part: 7781-B | Unit price: 12.50 inc GST');
  assert.ok(line);
  assert.equal(line.customerPartNo, '7781-B');
  assert.equal(line.qty, 3);
  assert.equal(line.uom, 'EA');
  assert.equal(line.unitPrice, 12.5);
  assert.equal(line.lineTotal, 37.5);
  assert.equal(line.gstIncluded, true);
  assert.deepEqual(line.warnings, []);
});

test('normalizes all canonical UOM aliases and flags unknown UOMs', () => {
  assert.equal(CANONICAL_UOMS.length, 10);
  assert.equal(normalizeUom('each'), 'EA');
  assert.equal(normalizeUom('cartons'), 'CTN');
  assert.equal(normalizeUom('boxes'), 'BOX');
  assert.equal(normalizeUom('pkt.'), 'PK');
  assert.equal(normalizeUom('kilos'), 'KG');
  assert.equal(normalizeUom('metres'), 'M');
  assert.equal(normalizeUom('ltrs'), 'L');
  assert.equal(normalizeUom('rolls'), 'ROLL');
  assert.equal(normalizeUom('prs'), 'PAIR');
  assert.equal(normalizeUom('kits'), 'SET');
  assert.equal(normalizeUom('pallet'), null);

  const line = parseOrderLine('SKU-10  Timber Beam  4 PALLET  100.00  400.00');
  assert.equal(line.uom, 'PALLET');
  assert.ok(line.warnings.some((w) => w.startsWith('UNKNOWN_UOM')));
});

test('converts pack sizes using explicit and inline rules', () => {
  const rule = parsePackRule('1 CTN = 12 EA');
  assert.deepEqual(rule, { fromUom: 'CTN', toUom: 'EA', factor: 12 });

  const conv = convertPackQty(5, 'cartons', '1 CTN = 12 EA', { unitPrice: 48 });
  assert.equal(conv.converted, true);
  assert.equal(conv.qty, 60);
  assert.equal(conv.uom, 'EA');
  assert.equal(conv.unitPrice, 4);

  const parsedWithRule = parseOrderLine('ABC-123  Widget  10 CTN  45.00  450.00', {
    packRules: ['1 CTN = 12 EA'],
  });
  assert.equal(parsedWithRule.qty, 120);
  assert.equal(parsedWithRule.uom, 'EA');
  assert.equal(parsedWithRule.unitPrice, 3.75);
  assert.equal(parsedWithRule.lineTotal, 450);
  assert.equal(parsedWithRule.originalQty, 10);
  assert.equal(parsedWithRule.originalUom, 'CTN');

  const parsedInline = parseOrderLine('2 CTN x VAL-90 Valve (1 CTN = 6 EA) @ $60.00');
  assert.equal(parsedInline.qty, 12);
  assert.equal(parsedInline.uom, 'EA');
  assert.equal(parsedInline.unitPrice, 10);
  assert.equal(parsedInline.lineTotal, 120);
});

test('handles Australian 10% and New Zealand 15% GST conversions both ways', () => {
  assert.equal(toIncGst(100, 0.1), 110);
  assert.equal(toExGst(110, 0.1), 100);
  assert.equal(toIncGst(100, 0.15), 115);
  assert.equal(toExGst(115, 0.15), 100);

  const auSplit = splitGst(110, { gstIncluded: true, gstRate: 0.1 });
  assert.deepEqual(auSplit, { exGst: 100, gst: 10, incGst: 110, gstRate: 0.1 });

  const nzSplit = splitGst(200, { gstIncluded: false, gstRate: 0.15 });
  assert.deepEqual(nzSplit, { exGst: 200, gst: 30, incGst: 230, gstRate: 0.15 });

  assert.equal(detectGstTreatment('Prices incl. GST'), true);
  assert.equal(detectGstTreatment('All prices + GST'), false);
  assert.equal(detectGstTreatment('Standard terms'), null);
});

test('flags line total mismatches over 1 cent and accepts 1 cent rounding', () => {
  const mismatch = parseOrderLine('ABC-123  Widget  10 CTN  45.00  440.00');
  assert.ok(mismatch.warnings.some((w) => w.startsWith('LINE_TOTAL_MISMATCH')));

  const withinOneCent = parseOrderLine('ABC-123  Widget  3 EA  10.00  30.01');
  assert.equal(withinOneCent.warnings.length, 0);
});

test('detects duplicate lines and reconciles full multi-line PO text', () => {
  const poText = [
    'Purchase Order: PO-2026-441',
    'PO Date: 09/12/2026',
    'All prices ex GST',
    'Part    Description    Qty    Price    Total',
    'ABC-123  Widget 20mm  10 EA  10.00  100.00',
    'ABC-123  Widget 20mm  10 EA  10.00  100.00',
    'XYZ-99  Seal Ring  5 PK  20.00  100.00',
    'Subtotal: $300.00',
    'GST (10%): $30.00',
    'Total: $340.00',
  ].join('\n');

  const po = parsePurchaseOrder(poText);
  assert.equal(po.poNumber, 'PO-2026-441');
  assert.equal(po.poDate, '2026-12-09');
  assert.equal(po.lines.length, 3);
  assert.equal(po.duplicates.length, 1);
  assert.equal(po.duplicates[0].key, 'ABC-123');
  assert.equal(po.duplicates[0].exactMatch, true);
  assert.equal(po.duplicates[0].totalQty, 20);
  assert.equal(po.reconciliation.balanced, false);
  assert.equal(po.reconciliation.discrepancies.length, 1);
  assert.equal(po.reconciliation.discrepancies[0].field, 'total');
  assert.equal(po.reconciliation.discrepancies[0].difference, 10);
  assert.equal(po.valid, false);
});

test('parses DD/MM/YYYY and written Australian dates and rejects invalid calendar dates', () => {
  assert.equal(parseAustralianDate('09/12/2026'), '2026-12-09');
  assert.equal(parseAustralianDate('5/1/26'), '2026-01-05');
  assert.equal(parseAustralianDate('29/02/2024'), '2024-02-29');
  assert.equal(parseAustralianDate('29/02/2026'), null);
  assert.equal(parseAustralianDate('31/04/2026'), null);
  assert.equal(parseAustralianDate('15/13/2026'), null);
  assert.equal(parseAustralianDate('9 Dec 2026'), '2026-12-09');
  assert.equal(parseAustralianDate('2026-12-09'), '2026-12-09');
});

test('exports RFC 4180 CSV with proper escaping', () => {
  const line = parseOrderLine('12 x ABC-123 Widget, "Heavy" Duty @ $4.50');
  const csv = toCsv([line]);
  const rows = csv.split('\n');
  assert.equal(rows.length, 2);
  assert.ok(rows[0].startsWith('lineNo,customerPartNo,description,qty,uom'));
  assert.ok(rows[1].includes('"Widget, ""Heavy"" Duty"'));
});

test('keeps backwards-compatible normalizePurchaseOrder export working', () => {
  const r = normalizePurchaseOrder({
    lines: [{ sku: 'abc-12', qty: 4, unitPrice: 25.5 }],
    taxRate: 0.1,
  });
  assert.equal(r.valid, true);
  assert.equal(r.lines[0].sku, 'ABC-12');
  assert.equal(r.subtotal, 102);
  assert.equal(r.grandTotal, 112.2);
});

test('reconcilePurchaseOrder supports mixed ex/inc GST lines and NZ 15% GST', () => {
  const lines = [
    parseOrderLine('10 x P-100 Flange @ $10.00 ex GST'),
    parseOrderLine('10 x P-200 Gasket @ $11.50 inc GST'),
  ];
  const rec = reconcilePurchaseOrder(lines, {
    gstRate: 0.15,
    statedSubtotal: 200,
    statedGst: 30,
    statedTotal: 230,
  });
  assert.equal(rec.balanced, true);
  assert.equal(rec.calculatedSubtotalExGst, 200);
  assert.equal(rec.calculatedGst, 30);
  assert.equal(rec.calculatedTotalIncGst, 230);
  assert.equal(detectDuplicateLines(lines).length, 0);
});
