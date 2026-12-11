/**
 * @typedef {Object} Chapter
 * @property {string} timestamp - Raw or formatted timestamp string (for example, "0:00" or "1:02:03").
 * @property {number} seconds - Offset from video start in non-negative integer seconds.
 * @property {string} label - Trimmed chapter title text (empty string if omitted on the line).
 * @property {number|null} line - 1-based source line number, or null when supplied as an array object without a line.
 */

/**
 * @typedef {Object} ChapterInput
 * @property {number} [seconds] - Offset in non-negative seconds.
 * @property {string} [timestamp] - Timestamp string used when seconds is omitted.
 * @property {string} [label] - Chapter title text.
 * @property {number|null} [line] - Optional 1-based line number.
 */

/**
 * @typedef {'error'|'warning'} IssueSeverity
 */

/**
 * @typedef {Object} ValidationIssue
 * @property {string} code - Machine-readable issue code.
 * @property {string} message - Plain description of the problem.
 * @property {number|null} line - 1-based line number where the issue occurs, or null for whole-description issues.
 * @property {IssueSeverity} severity - Either "error" or "warning".
 */

/**
 * @typedef {Object} ValidateChaptersOptions
 * @property {number} [videoLengthSeconds] - Total video length in seconds, used to catch timestamps past the end and short final chapters.
 */

/**
 * @typedef {Object} ValidateChaptersResult
 * @property {boolean} ok - True when there are zero error-severity issues.
 * @property {Chapter[]} chapters - Normalized chapter entries evaluated.
 * @property {ValidationIssue[]} issues - Ordered list of chapter validation issues.
 */

/**
 * @typedef {Object} PreviewOptions
 * @property {number} [chars=125] - Maximum character budget for the collapsed preview (varies on YouTube by device and viewport).
 * @property {string} [ellipsis=''] - Optional suffix appended only when text is truncated (counted inside chars).
 */

/**
 * @typedef {Object} CheckDescriptionOptions
 * @property {number} [videoLengthSeconds] - Optional video duration in seconds passed to chapter validation.
 * @property {number} [previewChars=125] - Maximum character budget passed to preview().
 * @property {string} [previewEllipsis=''] - Optional suffix passed to preview().
 */

/**
 * @typedef {Object} DescriptionCheckResult
 * @property {boolean} ok - True when there are zero error-severity issues across description and chapter checks.
 * @property {number} chars - Total character count of the description.
 * @property {number} remaining - Remaining characters before YouTube's 5,000-character ceiling (negative when over).
 * @property {ValidationIssue[]} issues - All description and chapter errors and warnings.
 * @property {Chapter[]} chapters - Parsed chapter entries in source order.
 * @property {string[]} hashtags - Hashtags found in source order (URL fragments excluded).
 * @property {number} hashtagCount - Total number of hashtags found.
 * @property {string[]} titleHashtags - First up to 3 hashtags eligible to show near the title (empty when more than 60 hashtags exist).
 * @property {string[]} links - HTTP and HTTPS URLs found in source order.
 * @property {number} linkCount - Total number of HTTP and HTTPS URLs found.
 * @property {string} preview - Collapsed preview text cut on a word boundary and never mid-URL.
 */

/**
 * @typedef {Object} FormatChaptersOptions
 * @property {string} [separator=' '] - Separator inserted between each timestamp and its non-empty label.
 */

/** YouTube documented maximum description length in characters. */
export const MAX_DESCRIPTION_CHARS = 5000;

/** YouTube documented minimum number of timestamps required for video chapters. */
export const MIN_CHAPTERS = 3;

/** YouTube documented minimum chapter length in seconds. */
export const MIN_CHAPTER_DURATION_SECONDS = 10;

/** YouTube documented hashtag limit; above this count YouTube ignores all hashtags on the video. */
export const MAX_HASHTAGS = 60;

/** Maximum number of description hashtags YouTube may display near the video title. */
export const MAX_TITLE_HASHTAGS = 3;

/**
 * Conservative default character budget for collapsed description previews.
 * YouTube does not publish a fixed cutoff; visible length varies by device, screen width, and line breaks.
 */
export const DEFAULT_PREVIEW_CHARS = 125;

const TS_3_PART_RE = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/;
const TS_2_PART_RE = /^([0-5]?\d):([0-5]\d)$/;

const TS_TOKEN = '(?:\\d{1,2}:[0-5]\\d:[0-5]\\d|[0-5]?\\d:[0-5]\\d)';

// Leading timestamp: 0:00 Intro, (0:00) Intro, [0:00] Intro, 0:00 - Intro, 0:00 | Intro, 0:00: Intro, or bare 0:00
const LEADING_CHAPTER_RE = new RegExp(
  `^(?:\\((${TS_TOKEN})\\)|\\[(${TS_TOKEN})\\]|(${TS_TOKEN}))(?!:\\d)(?:$|(?:[ \\t]*[-|](?:[ \\t]+|$)|[-|](?![0-9])[ \\t]*|[ \\t]*:(?=[ \\t]|$)[ \\t]*|[ \\t]+)(.*))$`
);

// Trailing timestamp: Intro 0:00, Intro - 0:00, Intro | 0:00, Intro: 0:00, Intro (0:00), Intro [0:00]
const TRAILING_CHAPTER_RE = new RegExp(
  `^(.+?)([ \\t]+[-|][ \\t]*|[ \\t]*[-|][ \\t]+|[ \\t]*:[ \\t]+|[ \\t]+)(?:\\((${TS_TOKEN})\\)|\\[(${TS_TOKEN})\\]|(${TS_TOKEN}))$`
);

const BULLET_PREFIX_RE = /^[-*+][ \t]+/;
const HTTP_URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const ANY_URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const HASHTAG_RE = /(?:^|[\s([{"'])(#[\p{L}\p{N}_]+)/gu;

/**
 * Zero-pad an integer to two digits.
 * @param {number} n
 * @returns {string}
 */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Strip trailing sentence punctuation and unmatched closing brackets from a raw URL token.
 * @param {string} raw
 * @returns {string}
 */
function trimUrlEnd(raw) {
  let url = raw;
  while (url.length > 0) {
    const last = url[url.length - 1];
    if (/[.,;:!?]/.test(last)) {
      url = url.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const opens = (url.match(/\(/g) || []).length;
      const closes = (url.match(/\)/g) || []).length;
      if (closes > opens) {
        url = url.slice(0, -1);
        continue;
      }
    }
    if (last === ']') {
      const opens = (url.match(/\[/g) || []).length;
      const closes = (url.match(/\]/g) || []).length;
      if (closes > opens) {
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return url;
}

/**
 * Find URL spans inside text.
 * @param {string} text
 * @param {{ includeWww?: boolean }} [options]
 * @returns {Array<{ url: string, start: number, end: number }>}
 */
function findUrlSpans(text, { includeWww = false } = {}) {
  const str = String(text ?? '');
  const re = includeWww ? new RegExp(ANY_URL_RE.source, 'gi') : new RegExp(HTTP_URL_RE.source, 'gi');
  /** @type {Array<{ url: string, start: number, end: number }>} */
  const spans = [];
  let match;
  while ((match = re.exec(str)) !== null) {
    const url = trimUrlEnd(match[0]);
    const valid = /^https?:\/\/[^/\s?#]+/i.test(url) || (includeWww && /^www\.[^/\s?#]+\.[^/\s?#]+/i.test(url));
    if (!valid) continue;
    spans.push({ url, start: match.index, end: match.index + url.length });
  }
  return spans;
}

/**
 * Replace URL spans with underscores of identical length so index positions stay aligned with the source string.
 * @param {string} text
 * @returns {string}
 */
function maskUrls(text) {
  const spans = findUrlSpans(text, { includeWww: true });
  if (spans.length === 0) return text;
  let out = '';
  let cursor = 0;
  for (const span of spans) {
    out += text.slice(cursor, span.start);
    out += '_'.repeat(span.end - span.start);
    cursor = span.end;
  }
  out += text.slice(cursor);
  return out;
}

/**
 * Convert a YouTube timestamp string ("0:00", "01:15", "1:02:03") into integer seconds.
 * Returns null when the input is not a valid timestamp.
 * @param {string} ts
 * @returns {number|null}
 */
export function toSeconds(ts) {
  if (typeof ts !== 'string') return null;
  const trimmed = ts.trim();
  if (!trimmed) return null;

  const three = trimmed.match(TS_3_PART_RE);
  if (three) {
    return Number(three[1]) * 3600 + Number(three[2]) * 60 + Number(three[3]);
  }

  const two = trimmed.match(TS_2_PART_RE);
  if (two) {
    return Number(two[1]) * 60 + Number(two[2]);
  }

  return null;
}

/**
 * Format a non-negative number of seconds as "m:ss" (or "h:mm:ss" when >= 3600 or forceHours is true).
 * Fractional seconds are floored toward zero.
 * @param {number} n
 * @param {{ forceHours?: boolean, padMinutes?: boolean }} [options]
 * @returns {string}
 */
export function fromSeconds(n, { forceHours = false, padMinutes = false } = {}) {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) {
    throw new RangeError('seconds must be a finite non-negative number');
  }
  const total = Math.floor(n);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (forceHours || hours > 0) {
    return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
  }

  const minPart = padMinutes ? pad2(minutes) : String(minutes);
  return `${minPart}:${pad2(seconds)}`;
}

/**
 * Parse a single description line as a chapter entry, or return null if it is not a chapter line.
 * @param {string} rawLine
 * @param {number} lineNumber
 * @returns {Chapter|null}
 */
function parseChapterLine(rawLine, lineNumber) {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const work = trimmed.replace(BULLET_PREFIX_RE, '');
  if (!work) return null;

  const masked = maskUrls(work);

  const leading = masked.match(LEADING_CHAPTER_RE);
  if (leading) {
    const timestamp = leading[1] || leading[2] || leading[3];
    const seconds = toSeconds(timestamp);
    if (seconds === null) return null;
    const rawLabel = leading[4] !== undefined ? work.slice(work.length - leading[4].length) : '';
    return {
      timestamp,
      seconds,
      label: rawLabel.trim(),
      line: lineNumber,
    };
  }

  const trailing = masked.match(TRAILING_CHAPTER_RE);
  if (trailing) {
    const timestamp = trailing[3] || trailing[4] || trailing[5];
    const seconds = toSeconds(timestamp);
    if (seconds === null) return null;
    const label = work.slice(0, trailing[1].length).trim();
    return {
      timestamp,
      seconds,
      label,
      line: lineNumber,
    };
  }

  return null;
}

/**
 * Find chapter lines anywhere in a YouTube video description.
 * Supports leading timestamps ("0:00 Intro", "00:00 Intro", "0:00 - Intro", "0:00 | Intro",
 * "(0:00) Intro", "[0:00] Intro", "1:02:03 Title") and labels before the timestamp ("Intro 0:00").
 * Ignores timestamp-like substrings inside URLs.
 * @param {string} text
 * @returns {Chapter[]}
 */
export function parseChapters(text = '') {
  const str = String(text ?? '');
  if (!str) return [];
  const lines = str.split(/\r?\n/);
  /** @type {Chapter[]} */
  const chapters = [];

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseChapterLine(lines[i], i + 1);
    if (parsed) {
      chapters.push(parsed);
    }
  }

  return chapters;
}

/**
 * Extract HTTP and HTTPS URLs from a description in source order.
 * @param {string} text
 * @returns {string[]}
 */
export function extractLinks(text = '') {
  return findUrlSpans(String(text ?? ''), { includeWww: false }).map((span) => span.url);
}

/**
 * Extract hashtags and their 1-based line numbers from a description, ignoring URL fragments.
 * @param {string} text
 * @returns {Array<{ tag: string, line: number }>}
 */
function extractHashtagMatches(text) {
  const str = String(text ?? '');
  if (!str) return [];
  const lines = str.split(/\r?\n/);
  /** @type {Array<{ tag: string, line: number }>} */
  const found = [];

  for (let i = 0; i < lines.length; i++) {
    const masked = maskUrls(lines[i]);
    const re = new RegExp(HASHTAG_RE.source, 'gu');
    let match;
    while ((match = re.exec(masked)) !== null) {
      found.push({ tag: match[1], line: i + 1 });
    }
  }

  return found;
}

/**
 * Extract hashtags from a description in source order, ignoring fragments inside URLs.
 * @param {string} text
 * @returns {string[]}
 */
export function extractHashtags(text = '') {
  return extractHashtagMatches(text).map((m) => m.tag);
}

/**
 * Validate chapter entries against YouTube's documented video chapter requirements.
 * Accepts either raw description text or an array of parsed/structured chapter objects.
 * @param {string | ChapterInput[]} chaptersOrText
 * @param {ValidateChaptersOptions} [options]
 * @returns {ValidateChaptersResult}
 */
export function validateChapters(chaptersOrText = '', options = {}) {
  const { videoLengthSeconds } = options ?? {};
  if (videoLengthSeconds !== undefined && videoLengthSeconds !== null) {
    if (typeof videoLengthSeconds !== 'number' || !Number.isFinite(videoLengthSeconds) || videoLengthSeconds < 0) {
      throw new RangeError('videoLengthSeconds must be a finite non-negative number');
    }
  }

  /** @type {ValidationIssue[]} */
  const issues = [];

  /** @type {Chapter[]} */
  let chapters;

  if (typeof chaptersOrText === 'string') {
    chapters = parseChapters(chaptersOrText);
  } else if (Array.isArray(chaptersOrText)) {
    const rawItems = chaptersOrText;
    const anyHour = rawItems.some((item) => {
      if (!item || typeof item !== 'object') return false;
      if (typeof item.seconds === 'number' && Number.isFinite(item.seconds)) return item.seconds >= 3600;
      if (typeof item.timestamp === 'string') {
        const s = toSeconds(item.timestamp);
        return s !== null && s >= 3600;
      }
      return false;
    });

    chapters = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      const line = item && typeof item.line === 'number' ? item.line : null;
      const label = item && typeof item.label === 'string' ? item.label.trim() : '';

      let seconds = null;
      let timestamp = '';

      if (item && typeof item.seconds === 'number' && Number.isFinite(item.seconds) && item.seconds >= 0) {
        seconds = Math.floor(item.seconds);
        timestamp = typeof item.timestamp === 'string' && item.timestamp.trim()
          ? item.timestamp.trim()
          : fromSeconds(seconds, { forceHours: anyHour });
      } else if (item && typeof item.timestamp === 'string') {
        const parsedSeconds = toSeconds(item.timestamp);
        if (parsedSeconds !== null) {
          seconds = parsedSeconds;
          timestamp = item.timestamp.trim();
        }
      }

      if (seconds === null) {
        issues.push({
          code: 'INVALID_TIMESTAMP',
          message: `Chapter entry at index ${i} does not have a valid timestamp or non-negative seconds value.`,
          line,
          severity: 'error',
        });
        continue;
      }

      chapters.push({ timestamp, seconds, label, line });
    }
  } else {
    chapters = [];
  }

  if (chapters.length < MIN_CHAPTERS) {
    issues.push({
      code: 'TOO_FEW_CHAPTERS',
      message: `YouTube requires at least ${MIN_CHAPTERS} timestamps for video chapters (found ${chapters.length}).`,
      line: chapters.length > 0 ? chapters[0].line : null,
      severity: 'error',
    });
  }

  if (chapters.length > 0 && chapters[0].seconds !== 0) {
    issues.push({
      code: 'FIRST_CHAPTER_NOT_ZERO',
      message: `First chapter timestamp must start at 00:00 (found ${chapters[0].timestamp}).`,
      line: chapters[0].line,
      severity: 'error',
    });
  }

  /** @type {Set<number>} */
  const seenSeconds = new Set();

  for (let i = 0; i < chapters.length; i++) {
    const curr = chapters[i];

    if (!curr.label) {
      issues.push({
        code: 'EMPTY_LABEL',
        message: `Chapter at ${curr.timestamp} is missing a title label.`,
        line: curr.line,
        severity: 'warning',
      });
    }

    const isDuplicate = seenSeconds.has(curr.seconds);
    if (isDuplicate) {
      issues.push({
        code: 'DUPLICATE_TIMESTAMP',
        message: `Duplicate chapter timestamp ${curr.timestamp}.`,
        line: curr.line,
        severity: 'error',
      });
    } else {
      seenSeconds.add(curr.seconds);
    }

    if (i > 0) {
      const prev = chapters[i - 1];
      const diff = curr.seconds - prev.seconds;
      if (diff < 0) {
        issues.push({
          code: 'OUT_OF_ORDER',
          message: `Chapter timestamp ${curr.timestamp} is earlier than previous timestamp ${prev.timestamp}.`,
          line: curr.line,
          severity: 'error',
        });
      } else if (diff > 0 && diff < MIN_CHAPTER_DURATION_SECONDS) {
        issues.push({
          code: 'CHAPTER_TOO_SHORT',
          message: `Chapter at ${prev.timestamp} is ${diff} seconds long (YouTube minimum is ${MIN_CHAPTER_DURATION_SECONDS} seconds before ${curr.timestamp}).`,
          line: prev.line,
          severity: 'error',
        });
      }
    }

    if (videoLengthSeconds !== undefined && videoLengthSeconds !== null && curr.seconds > videoLengthSeconds) {
      issues.push({
        code: 'TIMESTAMP_PAST_VIDEO_END',
        message: `Chapter timestamp ${curr.timestamp} (${curr.seconds}s) exceeds video length (${videoLengthSeconds}s).`,
        line: curr.line,
        severity: 'error',
      });
    }
  }

  if (videoLengthSeconds !== undefined && videoLengthSeconds !== null && chapters.length > 0) {
    const last = chapters[chapters.length - 1];
    if (last.seconds <= videoLengthSeconds) {
      const finalDuration = videoLengthSeconds - last.seconds;
      if (finalDuration < MIN_CHAPTER_DURATION_SECONDS) {
        issues.push({
          code: 'FINAL_CHAPTER_TOO_SHORT',
          message: `Final chapter at ${last.timestamp} is ${finalDuration} seconds long before video end (YouTube minimum is ${MIN_CHAPTER_DURATION_SECONDS} seconds).`,
          line: last.line,
          severity: 'error',
        });
      }
    }
  }

  const ok = !issues.some((issue) => issue.severity === 'error');
  return { ok, chapters, issues };
}

/**
 * Produce the collapsed preview snippet shown before "...more".
 * Cuts on a word boundary and never cuts through the middle of a URL.
 * Defaults to 125 characters (a conservative estimate; YouTube's actual cutoff varies by device and layout).
 * @param {string} text
 * @param {PreviewOptions} [options]
 * @returns {string}
 */
export function preview(text = '', options = {}) {
  const { chars = DEFAULT_PREVIEW_CHARS, ellipsis = '' } = options ?? {};
  if (typeof chars !== 'number' || !Number.isFinite(chars) || chars < 0) {
    throw new RangeError('chars must be a finite non-negative number');
  }
  const suffix = String(ellipsis ?? '');
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!normalized || chars === 0) return '';
  if (normalized.length <= chars) return normalized;

  const budget = Math.max(0, Math.floor(chars) - suffix.length);
  if (budget === 0) return '';

  const urlSpans = findUrlSpans(normalized, { includeWww: true });
  let cut = budget;

  // Never split inside a URL
  for (const span of urlSpans) {
    if (span.start < cut && cut < span.end) {
      cut = span.start;
      break;
    }
  }

  // If cut lands inside a non-URL word, back up to the preceding whitespace boundary
  if (cut > 0 && cut < normalized.length && !/\s/.test(normalized[cut]) && !/\s/.test(normalized[cut - 1])) {
    const before = normalized.slice(0, cut);
    let lastWs = -1;
    for (let i = before.length - 1; i >= 0; i--) {
      if (/\s/.test(before[i])) {
        lastWs = i;
        break;
      }
    }
    if (lastWs !== -1) {
      cut = lastWs;
    }
  }

  const result = normalized.slice(0, cut).trimEnd();
  if (!result) return '';
  return suffix ? `${result}${suffix}` : result;
}

/**
 * Run a full lint pass on a YouTube video description.
 * Checks the 5,000-character ceiling, disallowed angle brackets (< and >), chapter rules (when timestamps are present),
 * hashtags (60-tag cutoff and first 3 title candidates), HTTP/HTTPS links, and collapsed preview text.
 * @param {string} text
 * @param {CheckDescriptionOptions} [options]
 * @returns {DescriptionCheckResult}
 */
export function checkDescription(text = '', options = {}) {
  const {
    videoLengthSeconds,
    previewChars = DEFAULT_PREVIEW_CHARS,
    previewEllipsis = '',
  } = options ?? {};

  if (videoLengthSeconds !== undefined && videoLengthSeconds !== null) {
    if (typeof videoLengthSeconds !== 'number' || !Number.isFinite(videoLengthSeconds) || videoLengthSeconds < 0) {
      throw new RangeError('videoLengthSeconds must be a finite non-negative number');
    }
  }

  const str = String(text ?? '');
  const chars = str.length;
  const remaining = MAX_DESCRIPTION_CHARS - chars;
  /** @type {ValidationIssue[]} */
  const issues = [];

  if (chars > MAX_DESCRIPTION_CHARS) {
    issues.push({
      code: 'DESCRIPTION_TOO_LONG',
      message: `Description is ${chars} characters, exceeding YouTube's ${MAX_DESCRIPTION_CHARS}-character limit by ${chars - MAX_DESCRIPTION_CHARS}.`,
      line: null,
      severity: 'error',
    });
  }

  const lines = str.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('<') || lines[i].includes('>')) {
      issues.push({
        code: 'DISALLOWED_ANGLE_BRACKET',
        message: 'Description contains disallowed angle brackets (< or >), which the YouTube Data API rejects.',
        line: i + 1,
        severity: 'error',
      });
    }
  }

  const chapters = parseChapters(str);
  if (chapters.length > 0) {
    const chapterCheck = validateChapters(chapters, { videoLengthSeconds });
    issues.push(...chapterCheck.issues);
  }

  const hashtagMatches = extractHashtagMatches(str);
  const hashtags = hashtagMatches.map((m) => m.tag);
  const hashtagCount = hashtags.length;
  if (hashtagCount > MAX_HASHTAGS) {
    issues.push({
      code: 'TOO_MANY_HASHTAGS',
      message: `Found ${hashtagCount} hashtags. YouTube ignores all hashtags on a video with more than ${MAX_HASHTAGS}.`,
      line: hashtagMatches[MAX_HASHTAGS].line,
      severity: 'warning',
    });
  }
  const titleHashtags = hashtagCount > MAX_HASHTAGS ? [] : hashtags.slice(0, MAX_TITLE_HASHTAGS);

  const links = extractLinks(str);
  const linkCount = links.length;
  const previewText = preview(str, { chars: previewChars, ellipsis: previewEllipsis });
  const ok = !issues.some((issue) => issue.severity === 'error');

  return {
    ok,
    chars,
    remaining,
    issues,
    chapters,
    hashtags,
    hashtagCount,
    titleHashtags,
    links,
    linkCount,
    preview: previewText,
  };
}

/**
 * Format structured chapter entries into clean description lines ("0:00 Intro").
 * Uses "h:mm:ss" across all lines only when at least one chapter is at or past one hour (3600 seconds).
 * @param {ChapterInput[]} list
 * @param {FormatChaptersOptions} [options]
 * @returns {string}
 */
export function formatChapters(list = [], options = {}) {
  const { separator = ' ' } = options ?? {};
  if (!Array.isArray(list) || list.length === 0) return '';

  /** @type {Array<{ seconds: number, label: string }>} */
  const normalized = list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new TypeError(`Chapter at index ${idx} must be an object`);
    }
    let seconds;
    if (typeof item.seconds === 'number') {
      if (!Number.isFinite(item.seconds) || item.seconds < 0) {
        throw new RangeError(`Chapter at index ${idx} has invalid seconds`);
      }
      seconds = Math.floor(item.seconds);
    } else if (typeof item.timestamp === 'string') {
      const parsed = toSeconds(item.timestamp);
      if (parsed === null) {
        throw new RangeError(`Chapter at index ${idx} has invalid timestamp: ${item.timestamp}`);
      }
      seconds = parsed;
    } else {
      throw new RangeError(`Chapter at index ${idx} requires a non-negative seconds value or timestamp`);
    }
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    return { seconds, label };
  });

  const useHours = normalized.some((item) => item.seconds >= 3600);
  const sep = String(separator);

  return normalized
    .map((item) => {
      const ts = fromSeconds(item.seconds, { forceHours: useHours });
      return item.label ? `${ts}${sep}${item.label}` : ts;
    })
    .join('\n');
}
