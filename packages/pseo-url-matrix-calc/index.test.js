import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPseoMatrix } from './index.js';
test('generates deduplicated programmatic SEO URL paths', () => {
  const r = buildPseoMatrix({ heads: ['CRM', 'Accounting'], modifiers: ['for Agencies', 'for Clinics'], prefix: '/tools' });
  assert.equal(r.uniquePages, 4);
  assert.equal(r.urls[0].path, '/tools/crm-for-agencies');
});
