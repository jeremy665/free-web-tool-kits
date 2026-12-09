# ai-citation-share-calc

Statistical calculator for AI search tracking runs. Takes sampled answers across engines and prompts and outputs per-brand mention rates, domain and brand citation share of voice, per-engine coverage, prompt win rates, Wilson 95% confidence intervals, required sample sizes, and under-sampled prompt flags.

Zero dependencies. ESM for Node 18+.

Browser version: https://aicitationtracking.com

## Install

```bash
npm install ai-citation-share-calc
```

## Sample script

```js
import { analyzeCitationShare, minRunsNeeded } from 'ai-citation-share-calc';

const samples = [
  { engine: 'chatgpt', prompt: 'best po software', run: 1, mentionedBrands: ['Acme', 'Beta'], citedDomains: ['https://acme.com/po', 'beta.io'] },
  { engine: 'perplexity', prompt: 'best po software', run: 2, mentionedBrands: ['Acme'], citedDomains: ['acme.com'] },
];

const report = analyzeCitationShare(samples, {
  minRunsPerPrompt: 5,
  brandDomains: { Acme: ['acme.com'], Beta: ['beta.io'] },
});

console.log(report.brands.Acme.mentionRate, report.domains['acme.com'].citationShareOfVoice);
console.log('Runs for +/-5% at 95% CI:', minRunsNeeded(0.05, 0.95));
console.log('Under-sampled:', report.underSampledPrompts);
```

## Functions

| Function | Summary |
| --- | --- |
| `analyzeCitationShare(samples, options?)` | Computes brand mention rates, citation share of voice (domain and mapped brand), per-engine breakdown, engine coverage, prompt win rates, Wilson intervals, and `underSampledPrompts`. |
| `wilsonInterval(successes, total, confidence?)` | Returns `{ rate, lower, upper, halfWidth, successes, total, confidence }` using the Wilson score formula. |
| `minRunsNeeded(margin, confidence?, estimatedRate?)` | Calculates the minimum sample size needed for a target half-width margin at the requested confidence level. |
| `normalQuantile(p)` | Computes the standard normal inverse CDF (probit) for arbitrary confidence levels. |
| `normalizeDomain(raw)` | Strips scheme, `www.`, port, path, and query string to produce a lowercase domain. |
| `calculateCitationShare(runs, brandDomain, options?)` | Single-domain helper accepting `{ engine, citations[] }` or `{ engine, citedDomains[] }` and returning per-engine rates with Wilson intervals. |

## Limits

- Assumes sampled runs are independent draws; repeated runs executed within seconds against cached model outputs will understate true variance.
- Matches domains strictly by normalized hostname (subdomains like `docs.acme.com` are tracked separately unless mapped together in `brandDomains`).
- Brand matching is exact after trimming, lowercasing, and applying `brandAliases`; it does not run NER or fuzzy string matching over raw answer prose.
- Wilson intervals describe sampling uncertainty for the chosen prompt set and do not adjust for prompt-weighting or search-volume bias.

## License

MIT
