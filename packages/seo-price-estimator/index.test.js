import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateSeoPrice } from './index.js';
test('scales national seo cost by competition and months', () => {
  const r = estimateSeoPrice({ scope: 'local', competition: 'medium', months: 6 });
  assert.equal(r.monthly.typical, 1500);
  assert.equal(r.total.typical, 9000);
});
