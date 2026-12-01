import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateAiSeoPricing } from './index.js';
test('calculates hybrid lane totals', () => {
  const r = estimateAiSeoPricing({ lane: 'hybrid_editorial', articlesPerMonth: 10, includeGeoTracking: true });
  assert.equal(r.monthlyLow, 2800);
  assert.equal(r.monthlyHigh, 8350);
  assert.equal(r.annualLow, 33600);
});
