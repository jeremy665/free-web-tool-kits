/**
 * @typedef {string | { value: string, slug?: string, data?: Record<string, unknown> }} MatrixTerm
 */

/**
 * @typedef {Object} MatrixRow
 * @property {string} slug - Normalized slug (relative to prefix).
 * @property {string} path - Full URL path including prefix.
 * @property {string} head - Raw head-term value.
 * @property {string} modifier - Raw modifier value.
 * @property {string|null} location - Raw location value, or null when locations are omitted.
 * @property {string} patternKey - Grouping key used for per-pattern capping.
 * @property {Record<string, unknown>} data - Merged structured data fields attached to this row.
 * @property {string[]} emptyDataFields - List of required or present data fields that are empty.
 */

/**
 * @typedef {Object} SlugCollision
 * @property {string} slug - Colliding slug.
 * @property {string} path - Colliding URL path.
 * @property {{ head: string, modifier: string, location: string|null }} kept - First combination kept.
 * @property {{ head: string, modifier: string, location: string|null }} dropped - Duplicate combination dropped.
 */

/**
 * @typedef {Object} NearDuplicatePair
 * @property {number} indexA - Row index of first URL.
 * @property {number} indexB - Row index of second URL.
 * @property {string} pathA - Path of first URL.
 * @property {string} pathB - Path of second URL.
 * @property {number} jaccard - Token Jaccard similarity in [0, 1].
 * @property {string[]} sharedTokens - Tokens present in both rows.
 */

/**
 * @typedef {Object} SitemapShardPlan
 * @property {number} index - 1-based shard number.
 * @property {string} filename - Suggested sitemap XML filename.
 * @property {number} urlCount - Number of URLs in this shard.
 * @property {number} byteLength - Exact UTF-8 byte length of the shard XML.
 */

/**
 * @typedef {Object} SitemapEstimate
 * @property {number} totalUrls - Total URLs evaluated.
 * @property {number} totalBytes - Total UTF-8 bytes across all shards.
 * @property {number} maxUrlsPerShard - URL limit per shard (default 50,000).
 * @property {number} maxBytesPerShard - Byte limit per shard (default 52,428,800 = 50 MiB).
 * @property {number} shardCount - Total sitemap files needed.
 * @property {'none'|'url_count'|'byte_size'|'both'} limitedBy - Which sitemap protocol limit triggered splitting.
 * @property {boolean} needsSitemapIndex - True when shardCount > 1.
 * @property {SitemapShardPlan[]} shards - Per-shard counts and byte sizes.
 */

/**
 * @typedef {Object} PseoMatrixOptions
 * @property {MatrixTerm[]} [heads=[]] - Primary head terms.
 * @property {MatrixTerm[]} [modifiers=[]] - Modifier terms crossed with each head.
 * @property {MatrixTerm[]} [locations=[]] - Optional location terms crossed with each head x modifier.
 * @property {string} [prefix='/'] - Leading URL path prefix.
 * @property {string} [pattern] - Path segment template using {head}, {modifier}, {location}.
 * @property {number} [maxPages=Infinity] - Global maximum number of generated URLs.
 * @property {number} [maxPerPattern=Infinity] - Maximum URLs kept per pattern group.
 * @property {'head'|'modifier'|'location'|'head+modifier'|((row: { head: string, modifier: string, location: string|null }) => string)} [patternGroupBy='head'] - Grouping selector for maxPerPattern.
 * @property {string} [baseUrl='https://example.com'] - Base origin used for sitemap size estimation.
 * @property {number} [nearDuplicateThreshold=0.8] - Jaccard similarity threshold (0..1) for flagging near-duplicate rows.
 * @property {boolean} [ignoreStopWords=false] - Ignore common English stop words during near-duplicate checks.
 * @property {string[]} [requiredDataFields] - Data keys that must be non-empty on every row.
 * @property {(ctx: { head: string, modifier: string, location: string|null, slug: string, path: string, data: Record<string, unknown> }) => Record<string, unknown>} [resolveRowData] - Optional hook to enrich or compute row data fields.
 * @property {boolean} [replaceAmpersand=true] - Transliterate "&" into "and" during slugification.
 */

export const DEFAULT_MAX_URLS_PER_SITEMAP = 50000;
export const DEFAULT_MAX_BYTES_PER_SITEMAP = 50 * 1024 * 1024; // 52,428,800 bytes (50 MiB)

const TRANSLITERATION_MAP = {
  ß: 'ss',
  ẞ: 'ss',
  æ: 'ae',
  Æ: 'ae',
  œ: 'oe',
  Œ: 'oe',
  ø: 'o',
  Ø: 'o',
  đ: 'd',
  Đ: 'd',
  ð: 'd',
  Ð: 'd',
  ł: 'l',
  Ł: 'l',
  þ: 'th',
  Þ: 'th',
  ħ: 'h',
  Ħ: 'h',
  ŋ: 'n',
  Ŋ: 'n',
  ı: 'i',
  İ: 'i',
};

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'from',
  'in',
  'near',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

const textEncoder = new TextEncoder();

/**
 * Return UTF-8 byte length of a string (works in Node 18+ and browsers).
 * @param {string} str
 * @returns {number}
 */
function utf8Bytes(str) {
  return textEncoder.encode(str).length;
}

/**
 * Transliterate accented and special Latin characters and convert text into a clean URL slug.
 * @param {string} input
 * @param {{ replaceAmpersand?: boolean, separator?: string }} [options]
 * @returns {string}
 */
export function slugify(input, { replaceAmpersand = true, separator = '-' } = {}) {
  let s = String(input ?? '').trim();
  if (!s) return '';

  // Transliterate characters not decomposed by Unicode NFD
  s = s.replace(/[ßẞæÆœŒøØđĐðÐłŁþÞħĦŋŊıİ]/g, (ch) => TRANSLITERATION_MAP[ch] || ch);
  // Normalize smart quotes / apostrophes so "don't" becomes "dont" instead of "don-t"
  s = s.replace(/['\u2018\u2019`]/g, '');
  if (replaceAmpersand) {
    s = s.replace(/&/g, ' and ');
  }

  s = s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const escapedSep = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return s
    .replace(/[^a-z0-9]+/g, separator)
    .replace(new RegExp(`^${escapedSep}+|${escapedSep}+$`, 'g'), '')
    .replace(new RegExp(`${escapedSep}{2,}`, 'g'), separator);
}

/**
 * Normalize a MatrixTerm (string or object) into { value, slug, data }.
 * @param {MatrixTerm} item
 * @param {boolean} replaceAmpersand
 * @returns {{ value: string, slug: string, data: Record<string, unknown> }}
 */
function normalizeTerm(item, replaceAmpersand) {
  if (item && typeof item === 'object') {
    const value = String(item.value ?? '').trim();
    const slug = item.slug ? slugify(item.slug, { replaceAmpersand }) : slugify(value, { replaceAmpersand });
    const data = item.data && typeof item.data === 'object' ? { ...item.data } : {};
    return { value, slug, data };
  }
  const value = String(item ?? '').trim();
  return { value, slug: slugify(value, { replaceAmpersand }), data: {} };
}

/**
 * Tokenize a URL slug, path, or phrase into a normalized set of words.
 * @param {string} text
 * @param {{ ignoreStopWords?: boolean }} [options]
 * @returns {Set<string>}
 */
export function tokenizeText(text, { ignoreStopWords = false } = {}) {
  const cleaned = slugify(text, { replaceAmpersand: false });
  const tokens = cleaned ? cleaned.split('-').filter(Boolean) : [];
  const set = new Set();
  for (const tok of tokens) {
    if (ignoreStopWords && STOP_WORDS.has(tok)) continue;
    set.add(tok);
  }
  return set;
}

/**
 * Compute token Jaccard similarity (|A intersect B| / |A union B|) between two strings or token sets.
 * @param {string | Set<string>} a
 * @param {string | Set<string>} b
 * @param {{ ignoreStopWords?: boolean }} [options]
 * @returns {number}
 */
export function tokenJaccard(a, b, options = {}) {
  const setA = a instanceof Set ? a : tokenizeText(a, options);
  const setB = b instanceof Set ? b : tokenizeText(b, options);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return Math.round((intersection / union) * 10000) / 10000;
}

/**
 * Flag near-duplicate rows whose token Jaccard similarity meets or exceeds `threshold`.
 * Uses an inverted token index to avoid comparing unrelated rows.
 * @param {Array<MatrixRow | { slug?: string, path?: string }>} rows
 * @param {{ threshold?: number, ignoreStopWords?: boolean }} [options]
 * @returns {NearDuplicatePair[]}
 */
export function findNearDuplicates(rows = [], { threshold = 0.8, ignoreStopWords = false } = {}) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new RangeError('threshold must be in (0, 1]');
  }

  /** @type {Array<Set<string>>} */
  const tokenSets = rows.map((row) => tokenizeText(row.slug || row.path || '', { ignoreStopWords }));
  /** @type {Map<string, number[]>} */
  const inverted = new Map();

  tokenSets.forEach((set, idx) => {
    for (const tok of set) {
      let bucket = inverted.get(tok);
      if (!bucket) {
        bucket = [];
        inverted.set(tok, bucket);
      }
      bucket.push(idx);
    }
  });

  /** @type {NearDuplicatePair[]} */
  const pairs = [];
  const seenPairs = new Set();

  for (let i = 0; i < rows.length; i++) {
    const setA = tokenSets[i];
    if (setA.size === 0) continue;

    /** @type {Set<number>} */
    const candidates = new Set();
    for (const tok of setA) {
      const bucket = inverted.get(tok);
      if (!bucket) continue;
      for (const j of bucket) {
        if (j > i) candidates.add(j);
      }
    }

    for (const j of candidates) {
      const pairKey = `${i}:${j}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const setB = tokenSets[j];
      const score = tokenJaccard(setA, setB);
      if (score >= threshold) {
        const sharedTokens = [...setA].filter((t) => setB.has(t)).sort();
        pairs.push({
          indexA: i,
          indexB: j,
          pathA: rows[i].path || rows[i].slug || '',
          pathB: rows[j].path || rows[j].slug || '',
          jaccard: score,
          sharedTokens,
        });
      }
    }
  }

  pairs.sort((a, b) => b.jaccard - a.jaccard || a.indexA - b.indexA || a.indexB - b.indexB);
  return pairs;
}

/**
 * Determine whether a data value is empty (null, undefined, blank string, or empty array).
 * @param {unknown} value
 * @returns {boolean}
 */
function isEmptyValue(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * Flag rows whose required (or present) data fields are empty.
 * @param {MatrixRow[]} rows
 * @param {string[]} [requiredFields]
 * @returns {Array<{ index: number, path: string, slug: string, missingFields: string[] }>}
 */
export function findEmptyDataRows(rows = [], requiredFields) {
  const flagged = [];
  rows.forEach((row, index) => {
    const data = row?.data && typeof row.data === 'object' ? row.data : {};
    const fieldsToCheck =
      Array.isArray(requiredFields) && requiredFields.length > 0 ? requiredFields : Object.keys(data);
    const missingFields = fieldsToCheck.filter((field) => isEmptyValue(data[field]));
    if (missingFields.length > 0) {
      flagged.push({
        index,
        path: row.path,
        slug: row.slug,
        missingFields,
      });
    }
  });
  return flagged;
}

/**
 * XML-escape a string for safe inclusion inside XML tags.
 * @param {string} str
 * @returns {string}
 */
function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const SITEMAP_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
const SITEMAP_FOOTER = '</urlset>\n';
const SITEMAP_WRAPPER_BYTES = utf8Bytes(SITEMAP_HEADER) + utf8Bytes(SITEMAP_FOOTER);

/**
 * Render one <url> XML entry for a sitemap.
 * @param {string | { path?: string, url?: string, lastmod?: string, changefreq?: string, priority?: number }} item
 * @param {{ baseUrl?: string, lastmod?: string, changefreq?: string, priority?: number }} opts
 * @returns {string}
 */
function formatUrlXmlEntry(item, opts) {
  const raw = typeof item === 'string' ? item : item.url || item.path || '';
  const base = String(opts.baseUrl || 'https://example.com').replace(/\/+$/, '');
  const loc = /^https?:\/\//i.test(raw) ? raw : `${base}${raw.startsWith('/') ? '' : '/'}${raw}`;
  const lastmod = (typeof item === 'object' && item.lastmod) || opts.lastmod;
  const changefreq = (typeof item === 'object' && item.changefreq) || opts.changefreq;
  const priority =
    typeof item === 'object' && item.priority !== undefined ? item.priority : opts.priority;

  let entry = `  <url>\n    <loc>${xmlEscape(loc)}</loc>\n`;
  if (lastmod) entry += `    <lastmod>${xmlEscape(lastmod)}</lastmod>\n`;
  if (changefreq) entry += `    <changefreq>${xmlEscape(changefreq)}</changefreq>\n`;
  if (priority !== undefined && priority !== null) entry += `    <priority>${Number(priority).toFixed(1)}</priority>\n`;
  entry += '  </url>\n';
  return entry;
}

/**
 * Partition URLs into sitemap shards obeying both the 50,000-URL and 50-MB protocol limits.
 * @param {Array<string | { path?: string, url?: string, lastmod?: string, changefreq?: string, priority?: number }>} urls
 * @param {{ baseUrl?: string, lastmod?: string, changefreq?: string, priority?: number, maxUrlsPerShard?: number, maxBytesPerShard?: number, filenamePrefix?: string }} [options]
 * @returns {{ estimate: SitemapEstimate, groups: Array<{ filename: string, entries: string[], byteLength: number }> }}
 */
function planSitemapShardsInternal(urls = [], options = {}) {
  const maxUrlsPerShard = options.maxUrlsPerShard ?? DEFAULT_MAX_URLS_PER_SITEMAP;
  const maxBytesPerShard = options.maxBytesPerShard ?? DEFAULT_MAX_BYTES_PER_SITEMAP;
  const filenamePrefix = options.filenamePrefix ?? 'sitemap';

  if (!Number.isInteger(maxUrlsPerShard) || maxUrlsPerShard < 1) {
    throw new RangeError('maxUrlsPerShard must be an integer >= 1');
  }
  if (!Number.isFinite(maxBytesPerShard) || maxBytesPerShard <= SITEMAP_WRAPPER_BYTES) {
    throw new RangeError(`maxBytesPerShard must be greater than wrapper size (${SITEMAP_WRAPPER_BYTES} bytes)`);
  }

  /** @type {Array<{ entries: string[], byteLength: number }>} */
  const groups = [];
  let hitUrlLimit = false;
  let hitByteLimit = false;

  let currentEntries = [];
  let currentBytes = SITEMAP_WRAPPER_BYTES;

  for (const item of urls) {
    const entry = formatUrlXmlEntry(item, options);
    const entryBytes = utf8Bytes(entry);
    if (SITEMAP_WRAPPER_BYTES + entryBytes > maxBytesPerShard) {
      throw new RangeError(`Single URL entry (${entryBytes} bytes) exceeds maxBytesPerShard (${maxBytesPerShard})`);
    }

    const wouldExceedUrls = currentEntries.length >= maxUrlsPerShard;
    const wouldExceedBytes = currentEntries.length > 0 && currentBytes + entryBytes > maxBytesPerShard;

    if (wouldExceedUrls || wouldExceedBytes) {
      if (wouldExceedUrls) hitUrlLimit = true;
      if (wouldExceedBytes) hitByteLimit = true;
      groups.push({ entries: currentEntries, byteLength: currentBytes });
      currentEntries = [];
      currentBytes = SITEMAP_WRAPPER_BYTES;
    }

    currentEntries.push(entry);
    currentBytes += entryBytes;
  }

  if (currentEntries.length > 0 || groups.length === 0) {
    groups.push({ entries: currentEntries, byteLength: currentBytes });
  }

  const single = groups.length === 1;
  const namedGroups = groups.map((g, idx) => ({
    filename: single ? `${filenamePrefix}.xml` : `${filenamePrefix}-${idx + 1}.xml`,
    entries: g.entries,
    byteLength: g.byteLength,
  }));

  const limitedBy =
    hitUrlLimit && hitByteLimit
      ? 'both'
      : hitUrlLimit
        ? 'url_count'
        : hitByteLimit
          ? 'byte_size'
          : 'none';

  const shards = namedGroups.map((g, idx) => ({
    index: idx + 1,
    filename: g.filename,
    urlCount: g.entries.length,
    byteLength: g.byteLength,
  }));

  return {
    estimate: {
      totalUrls: urls.length,
      totalBytes: namedGroups.reduce((sum, g) => sum + g.byteLength, 0),
      maxUrlsPerShard,
      maxBytesPerShard,
      shardCount: namedGroups.length,
      limitedBy,
      needsSitemapIndex: namedGroups.length > 1,
      shards,
    },
    groups: namedGroups,
  };
}

/**
 * Estimate sitemap shard count and byte sizes under the 50,000 URL and 50 MB rules.
 * @param {Array<string | { path?: string, url?: string, lastmod?: string, changefreq?: string, priority?: number }>} urls
 * @param {{ baseUrl?: string, lastmod?: string, changefreq?: string, priority?: number, maxUrlsPerShard?: number, maxBytesPerShard?: number, filenamePrefix?: string }} [options]
 * @returns {SitemapEstimate}
 */
export function estimateSitemapShards(urls = [], options = {}) {
  return planSitemapShardsInternal(urls, options).estimate;
}

/**
 * Generate sitemap XML strings (and a sitemap index XML string when more than one shard is required).
 * @param {Array<string | { path?: string, url?: string, lastmod?: string, changefreq?: string, priority?: number }>} urls
 * @param {{ baseUrl?: string, sitemapBaseUrl?: string, lastmod?: string, changefreq?: string, priority?: number, maxUrlsPerShard?: number, maxBytesPerShard?: number, filenamePrefix?: string }} [options]
 * @returns {{ sitemaps: Array<{ filename: string, xml: string, urlCount: number, byteLength: number }>, sitemapIndexXml: string|null, estimate: SitemapEstimate }}
 */
export function toSitemapXml(urls = [], options = {}) {
  const { estimate, groups } = planSitemapShardsInternal(urls, options);
  const sitemaps = groups.map((g) => ({
    filename: g.filename,
    xml: `${SITEMAP_HEADER}${g.entries.join('')}${SITEMAP_FOOTER}`,
    urlCount: g.entries.length,
    byteLength: g.byteLength,
  }));

  let sitemapIndexXml = null;
  if (sitemaps.length > 1) {
    const indexBase = String(options.sitemapBaseUrl || options.baseUrl || 'https://example.com').replace(
      /\/+$/,
      '',
    );
    const items = sitemaps
      .map((s) => {
        let block = `  <sitemap>\n    <loc>${xmlEscape(`${indexBase}/${s.filename}`)}</loc>\n`;
        if (options.lastmod) block += `    <lastmod>${xmlEscape(options.lastmod)}</lastmod>\n`;
        block += '  </sitemap>\n';
        return block;
      })
      .join('');
    sitemapIndexXml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      items +
      '</sitemapindex>\n';
  }

  return { sitemaps, sitemapIndexXml, estimate };
}

/**
 * Escape a CSV cell per RFC 4180.
 * @param {unknown} val
 * @returns {string}
 */
function csvCell(val) {
  if (val === null || val === undefined) return '';
  const s = Array.isArray(val) ? val.join('; ') : String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * Export matrix rows to an RFC 4180 CSV string.
 * @param {MatrixRow[]} rows
 * @param {{ includeDataColumns?: boolean, includeHeader?: boolean }} [options]
 * @returns {string}
 */
export function toCsv(rows = [], { includeDataColumns = true, includeHeader = true } = {}) {
  const dataKeys = [];
  if (includeDataColumns) {
    const seen = new Set();
    for (const row of rows) {
      if (row?.data && typeof row.data === 'object') {
        for (const k of Object.keys(row.data)) {
          if (!seen.has(k)) {
            seen.add(k);
            dataKeys.push(k);
          }
        }
      }
    }
  }

  const headers = ['path', 'slug', 'head', 'modifier', 'location', ...dataKeys, 'emptyDataFields'];
  const lines = [];
  if (includeHeader) lines.push(headers.map(csvCell).join(','));

  for (const row of rows) {
    const vals = [
      row.path,
      row.slug,
      row.head,
      row.modifier,
      row.location ?? '',
      ...dataKeys.map((k) => row.data?.[k] ?? ''),
      row.emptyDataFields || [],
    ];
    lines.push(vals.map(csvCell).join(','));
  }

  return lines.join('\n');
}

/**
 * Build a head-term x modifier (x optional location) programmatic SEO URL matrix with
 * accent transliteration, collision deduplication, per-pattern capping, sitemap shard
 * estimation, near-duplicate flagging, and empty-data flagging.
 * @param {PseoMatrixOptions} [options]
 */
export function buildPseoMatrix(options = {}) {
  const {
    heads = [],
    modifiers = [],
    locations = [],
    prefix = '/',
    pattern,
    maxPages = Infinity,
    maxPerPattern = Infinity,
    patternGroupBy = 'head',
    baseUrl = 'https://example.com',
    nearDuplicateThreshold = 0.8,
    ignoreStopWords = false,
    requiredDataFields,
    resolveRowData,
    replaceAmpersand = true,
  } = options;

  const cleanPrefix = prefix
    ? prefix.startsWith('/')
      ? prefix.replace(/\/+$/, '')
      : `/${prefix.replace(/\/+$/, '')}`
    : '';

  const normHeads = heads.map((h) => normalizeTerm(h, replaceAmpersand));
  const normModifiers = modifiers.map((m) => normalizeTerm(m, replaceAmpersand));
  const hasLocations = Array.isArray(locations) && locations.length > 0;
  const normLocations = hasLocations ? locations.map((l) => normalizeTerm(l, replaceAmpersand)) : [null];

  const effectivePattern =
    pattern || (hasLocations ? '{head}-{modifier}-{location}' : '{head}-{modifier}');

  const totalCombinations = normHeads.length * normModifiers.length * normLocations.length;

  /** @type {Map<string, { head: string, modifier: string, location: string|null }>} */
  const seenPaths = new Map();
  /** @type {Map<string, number>} */
  const patternCounts = new Map();
  /** @type {Record<string, number>} */
  const cappedByPattern = {};
  /** @type {SlugCollision[]} */
  const collisions = [];
  /** @type {MatrixRow[]} */
  const urls = [];
  let cappedCount = 0;

  const getPatternKey = (headVal, modVal, locVal) => {
    if (typeof patternGroupBy === 'function') {
      return String(patternGroupBy({ head: headVal, modifier: modVal, location: locVal }));
    }
    if (patternGroupBy === 'modifier') return modVal;
    if (patternGroupBy === 'location') return locVal ?? '';
    if (patternGroupBy === 'head+modifier') return `${headVal}|${modVal}`;
    return headVal;
  };

  outer: for (const h of normHeads) {
    for (const m of normModifiers) {
      for (const l of normLocations) {
        if (urls.length >= maxPages) {
          cappedCount++;
          continue;
        }

        const rawTemplate = effectivePattern
          .replace(/\{head\}/g, h.slug)
          .replace(/\{modifier\}/g, m.slug)
          .replace(/\{location\}/g, l ? l.slug : '');

        // Slugify each path segment individually so slash templates like "{head}/{modifier}" stay valid
        const slug = rawTemplate
          .split('/')
          .map((seg) => slugify(seg, { replaceAmpersand: false }))
          .filter(Boolean)
          .join('/');

        if (!slug) continue;

        const path = `${cleanPrefix}/${slug}`.replace(/\/{2,}/g, '/');
        const combo = { head: h.value, modifier: m.value, location: l ? l.value : null };

        if (seenPaths.has(path)) {
          collisions.push({
            slug,
            path,
            kept: seenPaths.get(path),
            dropped: combo,
          });
          continue;
        }

        const pKey = getPatternKey(h.value, m.value, l ? l.value : null);
        const currentForPattern = patternCounts.get(pKey) || 0;
        if (currentForPattern >= maxPerPattern) {
          cappedCount++;
          cappedByPattern[pKey] = (cappedByPattern[pKey] || 0) + 1;
          continue;
        }

        seenPaths.set(path, combo);
        patternCounts.set(pKey, currentForPattern + 1);

        const mergedData = {
          ...h.data,
          ...m.data,
          ...(l ? l.data : {}),
        };
        const data =
          typeof resolveRowData === 'function'
            ? { ...mergedData, ...resolveRowData({ ...combo, slug, path, data: mergedData }) }
            : mergedData;

        const fieldsToCheck =
          Array.isArray(requiredDataFields) && requiredDataFields.length > 0
            ? requiredDataFields
            : Object.keys(data);
        const emptyDataFields = fieldsToCheck.filter((f) => isEmptyValue(data[f]));

        urls.push({
          slug,
          path,
          head: h.value,
          modifier: m.value,
          location: l ? l.value : null,
          patternKey: pKey,
          data,
          emptyDataFields,
        });

        if (urls.length >= maxPages && !Number.isFinite(maxPerPattern)) {
          // Continue counting remaining combinations only if needed, otherwise break cleanly
          if (totalCombinations - urls.length - collisions.length > 0) {
            cappedCount += totalCombinations - urls.length - collisions.length;
          }
          break outer;
        }
      }
    }
  }

  const sitemapEstimate = estimateSitemapShards(urls, { baseUrl });
  const nearDuplicates = findNearDuplicates(urls, {
    threshold: nearDuplicateThreshold,
    ignoreStopWords,
  });
  const emptyDataRows = findEmptyDataRows(urls, requiredDataFields);

  return {
    totalCombinations,
    uniquePages: urls.length,
    collisionCount: collisions.length,
    collisions,
    cappedCount,
    cappedByPattern,
    estimatedSitemapFiles: sitemapEstimate.shardCount,
    sitemapEstimate,
    nearDuplicates,
    emptyDataRows,
    urls,
  };
}
