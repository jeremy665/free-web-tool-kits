export function calculateCitationShare(runs = [], brandDomain = '') {
  const target = String(brandDomain).toLowerCase().replace(/^www\./, '').trim();
  const byEngine = {};
  let totalPrompts = 0;
  let citedPrompts = 0;
  for (const run of runs) {
    const engine = String(run?.engine || 'unknown').toLowerCase();
    const citations = Array.isArray(run?.citations) ? run.citations.map((c) => String(c).toLowerCase()) : [];
    const hit = target ? citations.some((c) => c.includes(target)) : citations.length > 0;
    totalPrompts++;
    if (hit) citedPrompts++;
    byEngine[engine] ||= { prompts: 0, cited: 0 };
    byEngine[engine].prompts++;
    if (hit) byEngine[engine].cited++;
  }
  for (const e of Object.values(byEngine)) e.citationRatePct = e.prompts ? Number(((e.cited / e.prompts) * 100).toFixed(1)) : 0;
  return { brandDomain: target, totalPrompts, citedPrompts, overallCitationRatePct: totalPrompts ? Number(((citedPrompts / totalPrompts) * 100).toFixed(1)) : 0, byEngine };
}
