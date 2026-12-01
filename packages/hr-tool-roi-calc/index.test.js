import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHrToolRoi } from './index.js';
test('calculates HR software net savings and ROI', () => {
  const r = calculateHrToolRoi({ employees: 40, hoursSavedPerWeek: 10, hrHourlyCost: 50, monthlySoftwareCost: 300 });
  assert.equal(r.annualHoursSaved, 520);
  assert.equal(r.annualLaborValue, 26000);
  assert.equal(r.netAnnualSavings, 22400);
});
