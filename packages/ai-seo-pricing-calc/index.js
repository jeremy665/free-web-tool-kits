const LANES = {
  diy_tools: { monthlyLow: 150, monthlyHigh: 600, perArticleLow: 5, perArticleHigh: 25 },
  hybrid_editorial: { monthlyLow: 1500, monthlyHigh: 4500, perArticleLow: 120, perArticleHigh: 350 },
  managed_agency: { monthlyLow: 3500, monthlyHigh: 12000, perArticleLow: 250, perArticleHigh: 650 },
};

export function estimateAiSeoPricing({ lane = 'hybrid_editorial', articlesPerMonth = 8, includeGeoTracking = true } = {}) {
  const cfg = LANES[lane];
  if (!cfg) throw new Error(`Unknown lane: ${lane}`);
  const count = Math.max(0, Math.min(200, Number(articlesPerMonth)));
  if (!Number.isFinite(count)) throw new Error('articlesPerMonth must be finite');
  const geoAddon = includeGeoTracking ? { low: 100, high: 350 } : { low: 0, high: 0 };
  const monthlyLow = Math.round(cfg.monthlyLow + count * cfg.perArticleLow + geoAddon.low);
  const monthlyHigh = Math.round(cfg.monthlyHigh + count * cfg.perArticleHigh + geoAddon.high);
  return { lane, articlesPerMonth: count, includeGeoTracking, monthlyLow, monthlyHigh, annualLow: monthlyLow * 12, annualHigh: monthlyHigh * 12 };
}
