# pseo-url-matrix-calc

Generate programmatic SEO URL matrices from head terms, modifiers, and optional locations. Handles Unicode accent transliteration, collision tracking, per-pattern capping, near-duplicate detection via token Jaccard, empty-data checks, 50,000-URL / 50-MB sitemap shard planning, and CSV or XML export.

Zero dependencies. ESM for Node 18+.

Browser version: https://programmaticseotool.com

## Install

```bash
npm install pseo-url-matrix-calc
```

## Example

```js
import { buildPseoMatrix, toSitemapXml, toCsv } from 'pseo-url-matrix-calc';

const matrix = buildPseoMatrix({
  heads: [{ value: 'Café POS', data: { title: 'Cafe POS' } }, 'CRM'],
  modifiers: ['for Bakeries', 'for Retailers'],
  locations: ['Sydney', 'Melbourne'],
  prefix: '/software',
  maxPerPattern: 3,
  requiredDataFields: ['title'],
});

const { sitemaps, sitemapIndexXml } = toSitemapXml(matrix.urls, { baseUrl: 'https://example.com' });
console.log(matrix.uniquePages, matrix.nearDuplicates.length, sitemaps.length, Boolean(sitemapIndexXml));
console.log(toCsv(matrix.urls));
```

## API reference

| Export | What it does |
| --- | --- |
| `buildPseoMatrix(options)` | Builds the `head x modifier (x location)` matrix, deduplicates collisions, applies `maxPerPattern` / `maxPages`, estimates sitemap shards, and flags near-duplicates and empty data rows. |
| `slugify(text, options?)` | Transliterates accents and special Latin letters (`é`, `ü`, `ß`, `ø`, `ł`, `æ`, `œ`) into lowercase URL slugs. |
| `tokenJaccard(a, b, options?)` | Returns token Jaccard similarity in `[0, 1]` between two strings or token sets. |
| `tokenizeText(text, options?)` | Splits text or slugs into a normalized token `Set`, optionally stripping stop words. |
| `findNearDuplicates(rows, options?)` | Flags pairs of rows whose token Jaccard score meets or exceeds `threshold` (default `0.8`). |
| `findEmptyDataRows(rows, requiredFields?)` | Reports rows missing required fields or containing blank strings, nulls, or empty arrays in `row.data`. |
| `estimateSitemapShards(urls, options?)` | Plans sitemap splits respecting both the 50,000-URL and 50-MB (52,428,800-byte) sitemap protocol ceilings. |
| `toSitemapXml(urls, options?)` | Emits XML strings for each shard plus a `<sitemapindex>` XML document when more than one shard is needed. |
| `toCsv(rows, options?)` | Exports matrix rows, merged `data` columns, and empty-field flags as RFC 4180 CSV. |

## Limits

- Near-duplicate detection compares slug tokens lexically using Jaccard similarity; it does not evaluate semantic synonyms (for example, "attorney" vs "lawyer").
- Transliteration covers Latin diacritics and common European ligatures; non-Latin scripts (Cyrillic, Arabic, CJK) are stripped unless pre-transliterated.
- Sitemap byte sizing measures uncompressed UTF-8 XML; gzipped `.xml.gz` sizes will be smaller on disk.
- Matrix generation runs in memory, so very large multi-million-row cross products should be chunked by pattern or capped with `maxPages`.

## License

MIT
