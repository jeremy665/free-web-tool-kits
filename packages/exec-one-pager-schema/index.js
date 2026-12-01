const REQUIRED_SECTIONS = ['headline', 'problem', 'solution', 'metrics', 'nextSteps'];

export function checkOnePagerFit({ sections = {}, maxWords = 450, wordsPerMinute = 220 } = {}) {
  const missing = REQUIRED_SECTIONS.filter((k) => !String(sections[k] || '').trim());
  const perSection = {};
  let totalWords = 0;
  for (const [k, v] of Object.entries(sections)) {
    const wc = String(v || '').trim().split(/\s+/).filter(Boolean).length;
    perSection[k] = wc;
    totalWords += wc;
  }
  const fitsSinglePage = totalWords > 0 && totalWords <= maxWords;
  const readingSeconds = Math.ceil((totalWords / Math.max(60, wordsPerMinute)) * 60);
  return { valid: missing.length === 0 && fitsSinglePage, fitsSinglePage, totalWords, maxWords, overflowWords: Math.max(0, totalWords - maxWords), readingSeconds, missing, perSection };
}
