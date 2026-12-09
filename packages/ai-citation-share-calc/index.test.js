import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalQuantile,
  wilsonInterval,
  minRunsNeeded,
  normalizeDomain,
  analyzeCitationShare,
  calculateCitationShare,
} from './index.js';

const sampleDataset = [
  // Prompt A: 5 runs across chatgpt + perplexity
  { engine: 'chatgpt', prompt: 'best wholesale po tool', run: 1, mentionedBrands: ['Acme', 'Beta'], citedDomains: ['https://www.acme.com/guide', 'beta.io'] },
  { engine: 'chatgpt', prompt: 'best wholesale po tool', run: 2, mentionedBrands: ['Acme'], citedDomains: ['acme.com'] },
  { engine: 'chatgpt', prompt: 'best wholesale po tool', run: 3, mentionedBrands: ['Beta'], citedDomains: ['beta.io'] },
  { engine: 'perplexity', prompt: 'best wholesale po tool', run: 4, mentionedBrands: ['Acme', 'Gamma'], citedDomains: ['acme.com', 'gamma.org'] },
  { engine: 'perplexity', prompt: 'best wholesale po tool', run: 5, mentionedBrands: ['Acme'], citedDomains: ['acme.com'] },
  // Prompt B: only 2 runs (under-sampled when minRunsPerPrompt = 5)
  { engine: 'chatgpt', prompt: 'edi vs email order entry', run: 1, mentionedBrands: ['Beta'], citedDomains: ['beta.io'] },
  { engine: 'ai-overviews', prompt: 'edi vs email order entry', run: 2, mentionedBrands: ['Acme', 'Beta'], citedDomains: ['beta.io', 'docs.acme.com'] },
];

test('computes accurate normal quantiles and Wilson 95% confidence intervals', () => {
  const z95 = normalQuantile(0.975);
  assert.ok(Math.abs(z95 - 1.959964) < 1e-5);

  const z99 = normalQuantile(0.995);
  assert.ok(Math.abs(z99 - 2.575829) < 1e-5);

  // 50/100 at 95%: lower ~ 0.4038, upper ~ 0.5962
  const w50 = wilsonInterval(50, 100, 0.95);
  assert.equal(w50.rate, 0.5);
  assert.ok(Math.abs(w50.lower - 0.4038) < 0.001);
  assert.ok(Math.abs(w50.upper - 0.5962) < 0.001);

  // Edge cases: 0/10 and 10/10 keep bounds strictly inside [0, 1]
  const wZero = wilsonInterval(0, 10, 0.95);
  assert.equal(wZero.rate, 0);
  assert.equal(wZero.lower, 0);
  assert.ok(wZero.upper > 0.2 && wZero.upper < 0.35);

  const wFull = wilsonInterval(10, 10, 0.95);
  assert.equal(wFull.rate, 1);
  assert.equal(wFull.upper, 1);
  assert.ok(wFull.lower > 0.65 && wFull.lower < 0.8);

  const wEmpty = wilsonInterval(0, 0, 0.95);
  assert.equal(wEmpty.lower, 0);
  assert.equal(wEmpty.upper, 1);
});

test('computes minRunsNeeded across standard margins and confidence levels', () => {
  assert.equal(minRunsNeeded(0.05, 0.95), 385);
  assert.equal(minRunsNeeded(0.1, 0.95), 97);
  assert.equal(minRunsNeeded(0.05, 0.99), 664);
  assert.equal(minRunsNeeded(0.05, 0.95, 0.2), 246);

  assert.throws(() => minRunsNeeded(0, 0.95), RangeError);
  assert.throws(() => minRunsNeeded(0.05, 1.2), RangeError);
});

test('normalizes cited domains from URLs and bare hostnames', () => {
  assert.equal(normalizeDomain('https://www.Example.COM/blog/post?a=1'), 'example.com');
  assert.equal(normalizeDomain('http://docs.acme.com:8080/api'), 'docs.acme.com');
  assert.equal(normalizeDomain('WWW.Beta.io'), 'beta.io');
});

test('computes brand mention rate, citation share of voice, engine coverage, and prompt win rate', () => {
  const res = analyzeCitationShare(sampleDataset, {
    minRunsPerPrompt: 5,
    brandDomains: {
      Acme: ['acme.com', 'docs.acme.com'],
      Beta: ['beta.io'],
    },
  });

  assert.equal(res.totalAnswers, 7);
  assert.equal(res.totalPrompts, 2);
  assert.equal(res.totalEngines, 3);

  // Acme mentioned in 5 of 7 answers
  assert.equal(res.brands.Acme.mentions, 5);
  assert.equal(res.brands.Acme.mentionRate.rate, 0.7143);
  assert.ok(res.brands.Acme.mentionRate.lower < 0.7143 && res.brands.Acme.mentionRate.upper > 0.7143);

  // Acme covered in all 3 engines (chatgpt, perplexity, ai-overviews)
  assert.equal(res.brands.Acme.engineCoverage.rate, 1);
  assert.deepEqual(res.brands.Acme.engineCoverage.enginesCovered, ['ai-overviews', 'chatgpt', 'perplexity']);

  // Beta covered in 2 of 3 engines (chatgpt, ai-overviews)
  assert.equal(res.brands.Beta.engineCoverage.successes, 2);
  assert.equal(res.brands.Beta.engineCoverage.total, 3);

  // Prompt win rate (winThreshold = 0.5):
  // Prompt A (5 runs): Acme 4/5 (win), Beta 2/5 (no)
  // Prompt B (2 runs): Acme 1/2 (win), Beta 2/2 (win)
  assert.equal(res.brands.Acme.promptWinRate.rate, 1);
  assert.equal(res.brands.Beta.promptWinRate.rate, 0.5);

  // Citation share of voice across 10 total citation slots:
  // acme.com (4) + docs.acme.com (1) = 5/10 = 0.5; beta.io = 4/10 = 0.4; gamma.org = 1/10 = 0.1
  assert.equal(res.totalDomainCitationSlots, 10);
  assert.equal(res.domains['acme.com'].citationShareOfVoice.rate, 0.4);
  assert.equal(res.domains['beta.io'].citationShareOfVoice.rate, 0.4);
  assert.equal(res.brands.Acme.citationShareOfVoice.rate, 0.5);
  assert.equal(res.brands.Beta.citationShareOfVoice.rate, 0.4);

  // Per-engine breakdown
  assert.equal(res.byEngine.chatgpt.answers, 4);
  assert.equal(res.byEngine.perplexity.brandMentionRates.Acme.rate, 1);
});

test('flags prompts with too few runs overall and per engine', () => {
  const res = analyzeCitationShare(sampleDataset, {
    minRunsPerPrompt: 5,
    minRunsPerEnginePrompt: 3,
  });

  // Overall: "edi vs email order entry" has 2 runs < 5
  const overallFlag = res.underSampledPrompts.find((u) => u.engine === null);
  assert.ok(overallFlag);
  assert.equal(overallFlag.prompt, 'edi vs email order entry');
  assert.equal(overallFlag.runs, 2);
  assert.equal(overallFlag.shortfall, 3);

  // Per-engine: perplexity on prompt A has 2 runs < 3
  const engineFlag = res.underSampledPrompts.find(
    (u) => u.engine === 'perplexity' && u.prompt === 'best wholesale po tool',
  );
  assert.ok(engineFlag);
  assert.equal(engineFlag.shortfall, 1);
});

test('merges brand aliases and includes tracked zero-count brands', () => {
  const res = analyzeCitationShare(
    [
      { engine: 'chatgpt', prompt: 'p1', run: 1, mentionedBrands: ['Acme Corp'], citedDomains: ['acme.com'] },
      { engine: 'chatgpt', prompt: 'p1', run: 2, mentionedBrands: ['acme'], citedDomains: ['acme.com'] },
    ],
    {
      brandAliases: { Acme: ['Acme Corp', 'acme'] },
      trackedBrands: ['Acme', 'SilentCo'],
      minRunsPerPrompt: 2,
    },
  );
  assert.equal(res.brands.Acme.mentions, 2);
  assert.equal(res.brands.SilentCo.mentions, 0);
  assert.equal(res.brands.SilentCo.mentionRate.rate, 0);
  assert.equal(res.underSampledPrompts.length, 0);
});

test('keeps backwards-compatible calculateCitationShare helper working', () => {
  const r = calculateCitationShare(
    [
      { engine: 'chatgpt', citations: ['https://example.com/guide'] },
      { engine: 'chatgpt', citations: ['https://other.com/post'] },
      { engine: 'perplexity', citations: ['https://www.example.com/tool'] },
    ],
    'example.com',
  );
  assert.equal(r.citedPrompts, 2);
  assert.equal(r.byEngine.chatgpt.citationRatePct, 50);
  assert.equal(r.byEngine.perplexity.citationRatePct, 100);
  assert.ok(r.overallWilson.lower < r.overallWilson.upper);
});
