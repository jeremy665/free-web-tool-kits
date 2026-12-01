const slugify = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function buildPseoMatrix({ heads = [], modifiers = [], prefix = '/', maxPages = 5000 } = {}) {
  const cleanPrefix = prefix.startsWith('/') ? prefix.replace(/\/+$/, '') : `/${prefix.replace(/\/+$/, '')}`;
  const seen = new Set();
  const urls = [];
  for (const h of heads) {
    for (const m of modifiers) {
      const slug = slugify(`${h} ${m}`);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      urls.push({ slug, path: `${cleanPrefix}/${slug}`, head: String(h).trim(), modifier: String(m).trim() });
      if (urls.length >= maxPages) break;
    }
    if (urls.length >= maxPages) break;
  }
  return { totalCombinations: heads.length * modifiers.length, uniquePages: urls.length, estimatedSitemapFiles: Math.max(1, Math.ceil(urls.length / 50000)), urls };
}
