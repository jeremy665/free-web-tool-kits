import test from 'node:test';
import assert from 'node:assert/strict';
import { validateYouTubeDescription } from './index.js';
test('validates YouTube chapter sequence and 00:00 rule', () => {
  const r = validateYouTubeDescription('Hook line\n00:00 Intro\n01:15 Main Demo\n04:30 Results');
  assert.equal(r.valid, true);
  assert.equal(r.chapters.length, 3);
  const bad = validateYouTubeDescription('00:15 Late start\n00:20 Too close');
  assert.equal(bad.valid, false);
});
