const TS_RE = /^(\d{1,2}:)?\d{1,2}:\d{2}\s+(.+)$/;

function toSeconds(ts) {
  const parts = ts.split(':').map(Number);
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
}

export function validateYouTubeDescription(text = '') {
  const str = String(text);
  const chars = str.length;
  const lines = str.split(/\r?\n/);
  const chapters = [];
  const errors = [];
  for (const line of lines) {
    const m = line.trim().match(TS_RE);
    if (m) {
      const token = line.trim().split(/\s+/)[0];
      chapters.push({ timestamp: token, seconds: toSeconds(token), label: m[2].trim() });
    }
  }
  if (chars > 5000) errors.push(`Description exceeds YouTube 5,000-character limit (${chars})`);
  if (chapters.length > 0) {
    if (chapters[0].seconds !== 0) errors.push('First chapter must start at 00:00');
    if (chapters.length < 3) errors.push('YouTube requires at least 3 chapters to render chapter bars');
    for (let i = 1; i < chapters.length; i++) {
      if (chapters[i].seconds - chapters[i - 1].seconds < 10) errors.push(`Chapter ${i + 1} must be at least 10 seconds after the previous chapter`);
    }
  }
  return { valid: errors.length === 0, errors, charCount: chars, remainingChars: 5000 - chars, aboveTheFoldPreview: str.slice(0, 150), chapters };
}
