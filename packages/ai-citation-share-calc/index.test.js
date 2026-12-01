import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCitationShare } from './index.js';
test('computes per-engine citation rates accurately', () => {
  const r = calculateCitationShare([
    { engine: 'chatgpt', citations: ['https://example.com/guide'] },
    { engine: 'chatgpt', citations: ['https://other.com/post'] },
    { engine: 'perplexity', citations: ['https://www.example.com/tool'] },
  ], 'example.com');
  assert.equal(r.citedPrompts, 2);
  assert.equal(r.byEngine.chatgpt.citationRatePct, 50);
  assert.equal(r.byEngine.perplexity.citationRatePct, 100);
});
