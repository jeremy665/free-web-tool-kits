const BASE_MONTHLY = {
  local: { low: 750, typical: 1500, high: 3000 },
  national: { low: 2000, typical: 4000, high: 8000 },
  ecommerce: { low: 2500, typical: 5000, high: 12000 },
  saas: { low: 3000, typical: 6000, high: 15000 },
};

const COMP_MULT = { low: 0.85, medium: 1.0, high: 1.35 };

export function estimateSeoPrice({ scope = 'national', competition = 'medium', months = 6 } = {}) {
  const base = BASE_MONTHLY[scope];
  if (!base) throw new Error(`Unknown scope: ${scope}`);
  const mult = COMP_MULT[competition];
  if (!mult) throw new Error(`Unknown competition: ${competition}`);
  const m = Math.max(1, Math.min(36, Math.round(Number(months))));
  const monthly = {
    low: Math.round((base.low * mult) / 50) * 50,
    typical: Math.round((base.typical * mult) / 50) * 50,
    high: Math.round((base.high * mult) / 50) * 50,
  };
  return { scope, competition, months: m, monthly, total: { low: monthly.low * m, typical: monthly.typical * m, high: monthly.high * m } };
}
