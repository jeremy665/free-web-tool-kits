/**
 * @typedef {Object} SampledAnswer
 * @property {string} engine - AI answer engine identifier (e.g. 'chatgpt', 'perplexity', 'ai-overviews').
 * @property {string} prompt - Prompt text or stable prompt ID.
 * @property {number|string} [run] - Run identifier or repetition number (e.g. 1, 2, 3).
 * @property {string[]} [mentionedBrands] - Brand names mentioned in this sampled answer.
 * @property {string[]} [citedDomains] - Domains or URLs cited in this sampled answer.
 */

/**
 * @typedef {Object} WilsonInterval
 * @property {number} rate - Observed proportion (successes / total) in [0, 1].
 * @property {number} lower - Lower confidence bound in [0, 1].
 * @property {number} upper - Upper confidence bound in [0, 1].
 * @property {number} halfWidth - Half of interval width ((upper - lower) / 2).
 * @property {number} successes - Count of successes.
 * @property {number} total - Sample size.
 * @property {number} confidence - Confidence level (e.g. 0.95).
 */

/**
 * @typedef {Object} AnalyzeOptions
 * @property {number} [confidence=0.95] - Confidence level for Wilson intervals (default 0.95).
 * @property {number} [winThreshold=0.5] - Minimum mention fraction across a prompt's runs for a brand to win that prompt.
 * @property {number} [minRunsPerPrompt=5] - Minimum runs per prompt before flagging as under-sampled.
 * @property {number} [minRunsPerEnginePrompt] - Optional minimum runs per (engine, prompt) cell.
 * @property {Record<string, string[]>} [brandAliases] - Map of canonical brand -> alias strings.
 * @property {Record<string, string[]>} [brandDomains] - Map of canonical brand -> owned domains for brand-level citation SOV.
 * @property {string[]} [trackedBrands] - Optional explicit list of brands to include even when count is 0.
 * @property {string[]} [trackedDomains] - Optional explicit list of domains to include even when count is 0.
 */

/**
 * @typedef {Object} UnderSampledPrompt
 * @property {string} prompt - Prompt text or ID.
 * @property {string|null} engine - Engine name when scoped per engine, or null for overall prompt runs.
 * @property {number} runs - Observed run count.
 * @property {number} requiredRuns - Minimum runs required.
 * @property {number} shortfall - Additional runs needed.
 */

const r4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;

/**
 * Standard normal inverse CDF (probit) via Peter Acklam's rational approximation.
 * Accurate to better than 1.2e-9 across (0, 1).
 * @param {number} p - Cumulative probability strictly between 0 and 1.
 * @returns {number}
 */
export function normalQuantile(p) {
  if (typeof p !== 'number' || !Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError('p must be a finite number strictly between 0 and 1');
  }

  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.38357751867269e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239;

  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;

  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
}

/**
 * Compute a Wilson score confidence interval for a binomial proportion.
 * @param {number} successes - Number of positive outcomes (0 <= successes <= total).
 * @param {number} total - Total trials (integer >= 0).
 * @param {number} [confidence=0.95] - Confidence level strictly between 0 and 1 (default 0.95).
 * @returns {WilsonInterval}
 */
export function wilsonInterval(successes, total, confidence = 0.95) {
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) {
    throw new RangeError('total must be an integer >= 0');
  }
  if (typeof successes !== 'number' || !Number.isInteger(successes) || successes < 0 || successes > total) {
    throw new RangeError('successes must be an integer between 0 and total');
  }
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence <= 0 || confidence >= 1) {
    throw new RangeError('confidence must be strictly between 0 and 1');
  }

  if (total === 0) {
    return { rate: 0, lower: 0, upper: 1, halfWidth: 0.5, successes: 0, total: 0, confidence };
  }

  const z = normalQuantile(1 - (1 - confidence) / 2);
  const z2 = z * z;
  const p = successes / total;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / denom;

  const lower = Math.max(0, center - margin);
  const upper = Math.min(1, center + margin);

  return {
    rate: r4(p),
    lower: r4(lower),
    upper: r4(upper),
    halfWidth: r4((upper - lower) / 2),
    successes,
    total,
    confidence,
  };
}

/**
 * Compute minimum number of sampled runs required to achieve a target margin of error
 * at a given confidence level (using worst-case p = 0.5 unless estimatedRate is provided).
 * @param {number} margin - Desired half-width margin of error in (0, 1), e.g. 0.05 for +/- 5%.
 * @param {number} [confidence=0.95] - Confidence level in (0, 1), e.g. 0.95 or 0.99.
 * @param {number} [estimatedRate=0.5] - Expected proportion in (0, 1); 0.5 maximizes required sample size.
 * @returns {number}
 */
export function minRunsNeeded(margin, confidence = 0.95, estimatedRate = 0.5) {
  if (typeof margin !== 'number' || !Number.isFinite(margin) || margin <= 0 || margin >= 1) {
    throw new RangeError('margin must be strictly between 0 and 1');
  }
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence <= 0 || confidence >= 1) {
    throw new RangeError('confidence must be strictly between 0 and 1');
  }
  if (
    typeof estimatedRate !== 'number' ||
    !Number.isFinite(estimatedRate) ||
    estimatedRate <= 0 ||
    estimatedRate >= 1
  ) {
    throw new RangeError('estimatedRate must be strictly between 0 and 1');
  }

  const z = normalQuantile(1 - (1 - confidence) / 2);
  return Math.ceil((z * z * estimatedRate * (1 - estimatedRate)) / (margin * margin));
}

/**
 * Normalize a cited URL or hostname into a bare lowercase domain without leading "www.".
 * @param {string} raw
 * @returns {string}
 */
export function normalizeDomain(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  try {
    const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    const u = new URL(withProto);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return s
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./, '')
      .split(/[/?#:]/)[0]
      .trim();
  }
}

/**
 * Build a lowercase alias lookup map from brandAliases config.
 * @param {Record<string, string[]>} [brandAliases]
 * @returns {Map<string, string>}
 */
function buildAliasLookup(brandAliases = {}) {
  const map = new Map();
  for (const [canonical, aliases] of Object.entries(brandAliases)) {
    const cleanCanonical = String(canonical).trim();
    if (!cleanCanonical) continue;
    map.set(cleanCanonical.toLowerCase(), cleanCanonical);
    if (Array.isArray(aliases)) {
      for (const a of aliases) {
        const cleanAlias = String(a || '').trim().toLowerCase();
        if (cleanAlias) map.set(cleanAlias, cleanCanonical);
      }
    }
  }
  return map;
}

/**
 * Normalize a brand name using an optional alias lookup map.
 * @param {string} raw
 * @param {Map<string, string>} aliasMap
 * @param {Map<string, string>} seenDisplayNames
 * @returns {string}
 */
function resolveBrandName(raw, aliasMap, seenDisplayNames) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (aliasMap.has(lower)) return aliasMap.get(lower);
  if (seenDisplayNames.has(lower)) return seenDisplayNames.get(lower);
  seenDisplayNames.set(lower, trimmed);
  return trimmed;
}

/**
 * Analyze sampled AI answers for per-brand mention rate, citation share of voice,
 * per-engine coverage, prompt win rate, Wilson 95% confidence intervals, and
 * under-sampled prompt warnings.
 * @param {SampledAnswer[]} samples
 * @param {AnalyzeOptions} [options]
 */
export function analyzeCitationShare(samples = [], options = {}) {
  if (!Array.isArray(samples)) {
    throw new TypeError('samples must be an array of sampled answers');
  }

  const confidence = options.confidence ?? 0.95;
  const winThreshold = options.winThreshold ?? 0.5;
  const minRunsPerPrompt = options.minRunsPerPrompt ?? 5;
  const minRunsPerEnginePrompt = options.minRunsPerEnginePrompt ?? null;

  if (typeof winThreshold !== 'number' || !Number.isFinite(winThreshold) || winThreshold <= 0 || winThreshold > 1) {
    throw new RangeError('winThreshold must be in (0, 1]');
  }
  if (!Number.isInteger(minRunsPerPrompt) || minRunsPerPrompt < 1) {
    throw new RangeError('minRunsPerPrompt must be an integer >= 1');
  }

  const aliasMap = buildAliasLookup(options.brandAliases);
  const seenDisplayNames = new Map();

  // Register tracked brands first so their display casing is preserved
  /** @type {Set<string>} */
  const allBrands = new Set();
  for (const b of options.trackedBrands || []) {
    const resolved = resolveBrandName(b, aliasMap, seenDisplayNames);
    if (resolved) allBrands.add(resolved);
  }
  for (const b of Object.keys(options.brandDomains || {})) {
    const resolved = resolveBrandName(b, aliasMap, seenDisplayNames);
    if (resolved) allBrands.add(resolved);
  }

  /** @type {Map<string, Set<string>>} */
  const brandDomainSets = new Map();
  for (const [b, doms] of Object.entries(options.brandDomains || {})) {
    const resolved = resolveBrandName(b, aliasMap, seenDisplayNames);
    if (!resolved) continue;
    const set = new Set((doms || []).map(normalizeDomain).filter(Boolean));
    brandDomainSets.set(resolved, set);
  }

  /** @type {Set<string>} */
  const allDomains = new Set((options.trackedDomains || []).map(normalizeDomain).filter(Boolean));
  /** @type {Set<string>} */
  const allEngines = new Set();
  /** @type {Set<string>} */
  const allPrompts = new Set();

  // Pre-normalize samples
  const normalized = samples.map((s, idx) => {
    const engine = String(s?.engine || 'unknown').trim().toLowerCase();
    const prompt = String(s?.prompt ?? `prompt-${idx + 1}`).trim();
    const run = s?.run ?? idx + 1;

    // Deduplicate brands and domains per answer for answer-level rates,
    // while also keeping deduplicated slots per answer for share of voice.
    const rawBrands = Array.isArray(s?.mentionedBrands) ? s.mentionedBrands : [];
    const brandsInAnswer = new Set();
    for (const b of rawBrands) {
      const resolved = resolveBrandName(b, aliasMap, seenDisplayNames);
      if (resolved) {
        brandsInAnswer.add(resolved);
        allBrands.add(resolved);
      }
    }

    const rawDomains = Array.isArray(s?.citedDomains)
      ? s.citedDomains
      : Array.isArray(s?.citations)
        ? s.citations
        : [];
    const domainList = [];
    const domainsInAnswer = new Set();
    for (const d of rawDomains) {
      const dom = normalizeDomain(d);
      if (dom) {
        domainList.push(dom);
        domainsInAnswer.add(dom);
        allDomains.add(dom);
      }
    }

    allEngines.add(engine);
    allPrompts.add(prompt);

    return { engine, prompt, run, brandsInAnswer, domainsInAnswer, domainList };
  });

  const totalAnswers = normalized.length;
  const totalPrompts = allPrompts.size;
  const totalEngines = allEngines.size;

  // Aggregate counts
  /** @type {Record<string, number>} */
  const brandMentionAnswers = {};
  /** @type {Record<string, number>} */
  const brandCitationAnswers = {};
  /** @type {Record<string, number>} */
  const brandCitationSlots = {};
  /** @type {Record<string, Set<string>>} */
  const brandEnginesMentioned = {};
  /** @type {Record<string, Set<string>>} */
  const brandEnginesCited = {};

  for (const b of allBrands) {
    brandMentionAnswers[b] = 0;
    brandCitationAnswers[b] = 0;
    brandCitationSlots[b] = 0;
    brandEnginesMentioned[b] = new Set();
    brandEnginesCited[b] = new Set();
  }

  /** @type {Record<string, number>} */
  const domainCitationAnswers = {};
  /** @type {Record<string, number>} */
  const domainCitationSlots = {};
  /** @type {Record<string, Set<string>>} */
  const domainEnginesCited = {};
  for (const d of allDomains) {
    domainCitationAnswers[d] = 0;
    domainCitationSlots[d] = 0;
    domainEnginesCited[d] = new Set();
  }

  let totalBrandMentionSlots = 0;
  let totalDomainCitationSlots = 0;

  /** @type {Map<string, { answers: number, prompts: Set<string>, brandMentions: Record<string, number>, domainAnswers: Record<string, number>, domainSlots: Record<string, number>, totalSlots: number }>} */
  const engineStats = new Map();
  for (const e of allEngines) {
    engineStats.set(e, {
      answers: 0,
      prompts: new Set(),
      brandMentions: {},
      domainAnswers: {},
      domainSlots: {},
      totalSlots: 0,
    });
  }

  /** @type {Map<string, { runs: number, engines: Set<string>, engineRuns: Map<string, number>, brandMentions: Record<string, number>, domainAnswers: Record<string, number> }>} */
  const promptStats = new Map();
  for (const p of allPrompts) {
    promptStats.set(p, {
      runs: 0,
      engines: new Set(),
      engineRuns: new Map(),
      brandMentions: {},
      domainAnswers: {},
    });
  }

  for (const row of normalized) {
    const eStat = engineStats.get(row.engine);
    eStat.answers++;
    eStat.prompts.add(row.prompt);

    const pStat = promptStats.get(row.prompt);
    pStat.runs++;
    pStat.engines.add(row.engine);
    pStat.engineRuns.set(row.engine, (pStat.engineRuns.get(row.engine) || 0) + 1);

    for (const b of row.brandsInAnswer) {
      brandMentionAnswers[b]++;
      totalBrandMentionSlots++;
      brandEnginesMentioned[b].add(row.engine);
      eStat.brandMentions[b] = (eStat.brandMentions[b] || 0) + 1;
      pStat.brandMentions[b] = (pStat.brandMentions[b] || 0) + 1;
    }

    for (const d of row.domainsInAnswer) {
      domainCitationAnswers[d]++;
      domainEnginesCited[d].add(row.engine);
      eStat.domainAnswers[d] = (eStat.domainAnswers[d] || 0) + 1;
      pStat.domainAnswers[d] = (pStat.domainAnswers[d] || 0) + 1;
    }

    for (const d of row.domainList) {
      domainCitationSlots[d]++;
      totalDomainCitationSlots++;
      eStat.domainSlots[d] = (eStat.domainSlots[d] || 0) + 1;
      eStat.totalSlots++;
    }

    for (const [b, domSet] of brandDomainSets.entries()) {
      let matchedAnswer = false;
      for (const d of row.domainList) {
        if (domSet.has(d)) {
          brandCitationSlots[b]++;
          matchedAnswer = true;
        }
      }
      if (matchedAnswer) {
        brandCitationAnswers[b]++;
        brandEnginesCited[b].add(row.engine);
      }
    }
  }

  // Per-prompt summary + brand prompt win counts
  /** @type {Record<string, number>} */
  const brandPromptWins = {};
  /** @type {Record<string, number>} */
  const brandTopPromptWins = {};
  for (const b of allBrands) {
    brandPromptWins[b] = 0;
    brandTopPromptWins[b] = 0;
  }

  /** @type {UnderSampledPrompt[]} */
  const underSampledPrompts = [];
  const byPrompt = [];

  for (const [prompt, pStat] of promptStats.entries()) {
    const underSampled = pStat.runs < minRunsPerPrompt;
    if (underSampled) {
      underSampledPrompts.push({
        prompt,
        engine: null,
        runs: pStat.runs,
        requiredRuns: minRunsPerPrompt,
        shortfall: minRunsPerPrompt - pStat.runs,
      });
    }

    if (minRunsPerEnginePrompt !== null) {
      for (const [engine, count] of pStat.engineRuns.entries()) {
        if (count < minRunsPerEnginePrompt) {
          underSampledPrompts.push({
            prompt,
            engine,
            runs: count,
            requiredRuns: minRunsPerEnginePrompt,
            shortfall: minRunsPerEnginePrompt - count,
          });
        }
      }
    }

    let maxMentions = 0;
    for (const count of Object.values(pStat.brandMentions)) {
      if (count > maxMentions) maxMentions = count;
    }

    const leadingBrands = [];
    for (const b of allBrands) {
      const mCount = pStat.brandMentions[b] || 0;
      const rate = pStat.runs > 0 ? mCount / pStat.runs : 0;
      if (rate >= winThreshold) {
        brandPromptWins[b]++;
      }
      if (maxMentions > 0 && mCount === maxMentions) {
        leadingBrands.push(b);
        brandTopPromptWins[b]++;
      }
    }

    byPrompt.push({
      prompt,
      runs: pStat.runs,
      engines: [...pStat.engines].sort(),
      brandMentions: { ...pStat.brandMentions },
      domainCitations: { ...pStat.domainAnswers },
      leadingBrands: leadingBrands.sort(),
      underSampled,
    });
  }

  // Per-brand report
  /** @type {Record<string, object>} */
  const brands = {};
  for (const b of [...allBrands].sort()) {
    const mentionRate = wilsonInterval(brandMentionAnswers[b], totalAnswers, confidence);
    const mentionShareOfVoice = wilsonInterval(
      brandMentionAnswers[b],
      totalBrandMentionSlots,
      confidence,
    );
    const promptWinRate = wilsonInterval(brandPromptWins[b], totalPrompts, confidence);
    const topPromptWinRate = wilsonInterval(brandTopPromptWins[b], totalPrompts, confidence);

    const hasMappedDomains = brandDomainSets.has(b);
    const citationRate = hasMappedDomains
      ? wilsonInterval(brandCitationAnswers[b], totalAnswers, confidence)
      : null;
    const citationShareOfVoice = hasMappedDomains
      ? wilsonInterval(brandCitationSlots[b], totalDomainCitationSlots, confidence)
      : null;

    const enginesMentionedList = [...brandEnginesMentioned[b]].sort();
    const engineCoverage = wilsonInterval(enginesMentionedList.length, totalEngines, confidence);

    /** @type {Record<string, WilsonInterval>} */
    const byEngineMentionRate = {};
    for (const [e, eStat] of engineStats.entries()) {
      byEngineMentionRate[e] = wilsonInterval(eStat.brandMentions[b] || 0, eStat.answers, confidence);
    }

    brands[b] = {
      mentions: brandMentionAnswers[b],
      mentionRate,
      mentionShareOfVoice,
      promptWinRate,
      topPromptWinRate,
      engineCoverage: {
        ...engineCoverage,
        enginesCovered: enginesMentionedList,
      },
      byEngineMentionRate,
      ...(hasMappedDomains ? { citationRate, citationShareOfVoice } : {}),
    };
  }

  // Per-domain citation share of voice & rate
  /** @type {Record<string, object>} */
  const domains = {};
  for (const d of [...allDomains].sort()) {
    const answerCitationRate = wilsonInterval(domainCitationAnswers[d], totalAnswers, confidence);
    const citationShareOfVoice = wilsonInterval(
      domainCitationSlots[d],
      totalDomainCitationSlots,
      confidence,
    );
    const enginesCovered = [...domainEnginesCited[d]].sort();
    const engineCoverage = wilsonInterval(enginesCovered.length, totalEngines, confidence);

    domains[d] = {
      citationCount: domainCitationSlots[d],
      answersCiting: domainCitationAnswers[d],
      answerCitationRate,
      citationShareOfVoice,
      engineCoverage: {
        ...engineCoverage,
        enginesCovered,
      },
    };
  }

  // Per-engine breakdown
  /** @type {Record<string, object>} */
  const byEngine = {};
  for (const [e, eStat] of [...engineStats.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    /** @type {Record<string, WilsonInterval>} */
    const brandMentionRates = {};
    for (const b of [...allBrands].sort()) {
      brandMentionRates[b] = wilsonInterval(eStat.brandMentions[b] || 0, eStat.answers, confidence);
    }
    /** @type {Record<string, WilsonInterval>} */
    const domainCitationRates = {};
    /** @type {Record<string, WilsonInterval>} */
    const domainCitationSov = {};
    for (const d of [...allDomains].sort()) {
      domainCitationRates[d] = wilsonInterval(eStat.domainAnswers[d] || 0, eStat.answers, confidence);
      domainCitationSov[d] = wilsonInterval(eStat.domainSlots[d] || 0, eStat.totalSlots, confidence);
    }

    byEngine[e] = {
      answers: eStat.answers,
      uniquePrompts: eStat.prompts.size,
      totalCitations: eStat.totalSlots,
      brandMentionRates,
      domainCitationRates,
      domainCitationSov,
    };
  }

  return {
    totalAnswers,
    totalPrompts,
    totalEngines,
    totalBrandMentionSlots,
    totalDomainCitationSlots,
    confidence,
    winThreshold,
    minRunsPerPrompt,
    brands,
    domains,
    byEngine,
    byPrompt,
    underSampledPrompts,
  };
}

/**
 * Legacy helper: compute per-engine and overall citation rate for a single target domain.
 * Accepts either `{ engine, citations: string[] }` or `{ engine, citedDomains: string[] }`.
 * @param {Array<{ engine?: string, citations?: string[], citedDomains?: string[] }>} runs
 * @param {string} [brandDomain='']
 * @param {{ confidence?: number }} [options]
 */
export function calculateCitationShare(runs = [], brandDomain = '', options = {}) {
  const target = normalizeDomain(brandDomain);
  const confidence = options.confidence ?? 0.95;
  /** @type {Record<string, { prompts: number, cited: number, citationRatePct?: number, wilson?: WilsonInterval }>} */
  const byEngine = {};
  let totalPrompts = 0;
  let citedPrompts = 0;

  for (const run of runs) {
    const engine = String(run?.engine || 'unknown').toLowerCase();
    const rawCites = Array.isArray(run?.citedDomains)
      ? run.citedDomains
      : Array.isArray(run?.citations)
        ? run.citations
        : [];
    const normalizedDomains = rawCites.map(normalizeDomain).filter(Boolean);
    const hit = target
      ? normalizedDomains.some((d) => d === target || d.endsWith(`.${target}`))
      : normalizedDomains.length > 0;

    totalPrompts++;
    if (hit) citedPrompts++;
    byEngine[engine] ||= { prompts: 0, cited: 0 };
    byEngine[engine].prompts++;
    if (hit) byEngine[engine].cited++;
  }

  for (const e of Object.values(byEngine)) {
    e.citationRatePct = e.prompts ? Number(((e.cited / e.prompts) * 100).toFixed(1)) : 0;
    e.wilson = wilsonInterval(e.cited, e.prompts, confidence);
  }

  return {
    brandDomain: target,
    totalPrompts,
    citedPrompts,
    overallCitationRatePct: totalPrompts ? Number(((citedPrompts / totalPrompts) * 100).toFixed(1)) : 0,
    overallWilson: wilsonInterval(citedPrompts, totalPrompts, confidence),
    byEngine,
  };
}
