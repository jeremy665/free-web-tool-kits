import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLastDay, buildNoticeLetter } from './index.js';
test('calculates 14-day business last day and builds letter', () => {
  const d = calculateLastDay('2026-12-01', 14);
  assert.equal(d.businessLastDay, '2026-12-15');
  const l = buildNoticeLetter({ noticeDate: '2026-12-01' });
  assert.ok(l.text.includes('2026-12-15'));
  assert.ok(l.wordCount > 35);
});
