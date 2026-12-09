import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MAX_URLS_PER_SITEMAP,
  DEFAULT_MAX_BYTES_PER_SITEMAP,
  slugify,
  tokenizeText,
  tokenJaccard,
  findNearDuplicates,
  findEmptyDataRows,
  estimateSitemapShards,
  toSitemapXml,
  toCsv,
  buildPseoMatrix,
} from './index.js';

test('transliterates accented and special Latin characters into clean slugs', () => {
  assert.equal(slugify('Café & Crème Brûlée'), 'cafe-and-creme-brulee');
  assert.equal(slugify('München Straße'), 'munchen-strasse');
  assert.equal(slugify('Łódź & København'), 'lodz-and-kobenhavn');
  assert.equal(slugify("Cœur d'Alene"), 'coeur-dalene');
  assert.equal(slugify('  Multiple---Spaces!!  '), 'multiple-spaces');
});

test('builds head x modifier x location matrix and tracks collisions', () => {
  const res = buildPseoMatrix({
    heads: ['Café POS', 'Cafe POS'],
    modifiers: ['for Bakeries'],
    locations: ['Sydney', 'Melbourne'],
    prefix: '/solutions',
  });

  assert.equal(res.totalCombinations, 4);
  assert.equal(res.uniquePages, 2);
  assert.equal(res.collisionCount, 2);
  assert.equal(res.urls[0].path, '/solutions/cafe-pos-for-bakeries-sydney');
  assert.equal(res.urls[1].path, '/solutions/cafe-pos-for-bakeries-melbourne');
  assert.equal(res.collisions[0].kept.head, 'Café POS');
  assert.equal(res.collisions[0].dropped.head, 'Cafe POS');
});

test('caps rows per pattern group and globally', () => {
  const res = buildPseoMatrix({
    heads: ['CRM', 'ERP'],
    modifiers: ['for Plumbing', 'for Electrical', 'for Roofing', 'for HVAC'],
    prefix: '/guides',
    maxPerPattern: 2,
    patternGroupBy: 'head',
  });

  assert.equal(res.uniquePages, 4);
  assert.equal(res.cappedCount, 4);
  assert.equal(res.cappedByPattern.CRM, 2);
  assert.equal(res.cappedByPattern.ERP, 2);
});

test('supports hierarchical slash templates', () => {
  const res = buildPseoMatrix({
    heads: ['Invoice Software'],
    modifiers: ['Small Business'],
    locations: ['Brisbane'],
    prefix: '/tools',
    pattern: '{head}/{modifier}/{location}',
  });
  assert.equal(res.urls[0].path, '/tools/invoice-software/small-business/brisbane');
});

test('flags near-duplicate rows using token Jaccard similarity', () => {
  assert.equal(tokenJaccard('best-crm-sydney', 'crm-best-sydney'), 1);
  assert.equal(tokenJaccard('crm-for-plumbers', 'accounting-for-dentists', { ignoreStopWords: true }), 0);

  const res = buildPseoMatrix({
    heads: ['Best CRM Tool', 'CRM Best Tool'],
    modifiers: ['Sydney', 'Perth'],
    nearDuplicateThreshold: 0.85,
  });

  // "best-crm-tool-sydney" and "crm-best-tool-sydney" have identical token sets -> Jaccard 1.0
  assert.equal(res.nearDuplicates.length, 2);
  assert.equal(res.nearDuplicates[0].jaccard, 1);
  assert.ok(tokenizeText('a-tool-for-teams', { ignoreStopWords: true }).has('tool'));
  assert.equal(tokenizeText('a-tool-for-teams', { ignoreStopWords: true }).has('for'), false);

  const direct = findNearDuplicates(
    [{ path: '/a-b-c-d', slug: 'a-b-c-d' }, { path: '/a-b-c-e', slug: 'a-b-c-e' }],
    { threshold: 0.6 },
  );
  // 3 shared / 5 union = 0.6
  assert.equal(direct.length, 1);
  assert.equal(direct[0].jaccard, 0.6);
});

test('flags rows with empty or missing data fields', () => {
  const res = buildPseoMatrix({
    heads: [
      { value: 'CRM', data: { title: 'CRM Guide', summary: 'Complete guide' } },
      { value: 'HRIS', data: { title: 'HRIS Guide', summary: '   ' } },
    ],
    modifiers: [{ value: 'Agencies', data: { cta: '' } }],
    requiredDataFields: ['title', 'summary', 'cta'],
  });

  assert.equal(res.emptyDataRows.length, 2);
  assert.deepEqual(res.emptyDataRows[0].missingFields, ['cta']);
  assert.deepEqual(res.emptyDataRows[1].missingFields, ['summary', 'cta']);

  const standalone = findEmptyDataRows([{ path: '/x', slug: 'x', data: { tags: [] } }]);
  assert.deepEqual(standalone[0].missingFields, ['tags']);
});

test('estimates sitemap shards under both 50,000 URL and byte-size limits', () => {
  assert.equal(DEFAULT_MAX_URLS_PER_SITEMAP, 50000);
  assert.equal(DEFAULT_MAX_BYTES_PER_SITEMAP, 52428800);

  const sampleUrls = Array.from({ length: 12 }, (_, i) => `/pages/item-number-${i + 1}`);

  // Trigger URL-count sharding
  const byUrlCount = estimateSitemapShards(sampleUrls, {
    baseUrl: 'https://programmaticseotool.com',
    maxUrlsPerShard: 5,
  });
  assert.equal(byUrlCount.shardCount, 3);
  assert.equal(byUrlCount.limitedBy, 'url_count');
  assert.equal(byUrlCount.needsSitemapIndex, true);

  // Trigger byte-size sharding well below URL count limit
  const byByteSize = estimateSitemapShards(sampleUrls, {
    baseUrl: 'https://programmaticseotool.com',
    maxUrlsPerShard: 50000,
    maxBytesPerShard: 500,
  });
  assert.ok(byByteSize.shardCount > 1);
  assert.equal(byByteSize.limitedBy, 'byte_size');
  assert.ok(byByteSize.shards.every((s) => s.byteLength <= 500));
});

test('exports valid XML sitemaps, sitemap index, and RFC 4180 CSV', () => {
  const matrix = buildPseoMatrix({
    heads: ['CRM', 'ERP', 'WMS'],
    modifiers: ['for Wholesale'],
    prefix: '/compare',
  });

  const xmlOut = toSitemapXml(matrix.urls, {
    baseUrl: 'https://programmaticseotool.com',
    lastmod: '2026-12-09',
    maxUrlsPerShard: 2,
  });

  assert.equal(xmlOut.sitemaps.length, 2);
  assert.ok(xmlOut.sitemaps[0].xml.includes('<loc>https://programmaticseotool.com/compare/crm-for-wholesale</loc>'));
  assert.ok(xmlOut.sitemaps[0].xml.includes('<lastmod>2026-12-09</lastmod>'));
  assert.ok(xmlOut.sitemapIndexXml && xmlOut.sitemapIndexXml.includes('<sitemapindex'));
  assert.ok(xmlOut.sitemapIndexXml.includes('sitemap-2.xml'));

  const csv = toCsv(matrix.urls);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[0].startsWith('path,slug,head,modifier,location'));
});

test('keeps backwards-compatible buildPseoMatrix defaults working', () => {
  const r = buildPseoMatrix({
    heads: ['CRM', 'Accounting'],
    modifiers: ['for Agencies', 'for Clinics'],
    prefix: '/tools',
  });
  assert.equal(r.uniquePages, 4);
  assert.equal(r.urls[0].path, '/tools/crm-for-agencies');
  assert.equal(r.estimatedSitemapFiles, 1);
});
