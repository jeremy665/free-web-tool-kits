import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePurchaseOrder } from './index.js';
test('normalizes PO lines and reconciles GST/tax', () => {
  const r = normalizePurchaseOrder({ lines: [{ sku: 'abc-12', qty: 4, unitPrice: 25.5 }], taxRate: 0.1 });
  assert.equal(r.valid, true);
  assert.equal(r.lines[0].sku, 'ABC-12');
  assert.equal(r.subtotal, 102);
  assert.equal(r.grandTotal, 112.2);
});
