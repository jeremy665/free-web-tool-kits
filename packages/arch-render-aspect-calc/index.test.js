import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRenderSpec } from './index.js';
test('computes 4k 16:9 print inches and 24mm FOV', () => {
  const r = calculateRenderSpec({ preset: '16:9_4k', dpi: 300, focalLengthMm: 24 });
  assert.equal(r.aspectRatio, '16:9');
  assert.equal(r.printInches.width, 12.8);
  assert.equal(r.horizontalFovDeg, 73.7);
});
