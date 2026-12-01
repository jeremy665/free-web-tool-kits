import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOnePagerFit } from './index.js';
test('validates complete one-pager within 450-word single-page budget', () => {
  const r = checkOnePagerFit({
    sections: { headline: 'Q1 Plan', problem: 'Churn is high.', solution: 'Fix onboarding.', metrics: 'Cut churn 20%.', nextSteps: 'Ship Monday.' },
  });
  assert.equal(r.valid, true);
  assert.equal(r.fitsSinglePage, true);
  assert.equal(r.missing.length, 0);
});
