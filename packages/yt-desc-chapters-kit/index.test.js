import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_DESCRIPTION_CHARS,
  MIN_CHAPTERS,
  MIN_CHAPTER_DURATION_SECONDS,
  MAX_HASHTAGS,
  MAX_TITLE_HASHTAGS,
  DEFAULT_PREVIEW_CHARS,
  toSeconds,
  fromSeconds,
  parseChapters,
  validateChapters,
  preview,
  extractHashtags,
  extractLinks,
  checkDescription,
  formatChapters,
} from './index.js';

test('converts timestamps between strings and seconds with validation', () => {
  assert.equal(toSeconds('0:00'), 0);
  assert.equal(toSeconds('00:00'), 0);
  assert.equal(toSeconds('1:05'), 65);
  assert.equal(toSeconds('59:59'), 3599);
  assert.equal(toSeconds('1:00:00'), 3600);
  assert.equal(toSeconds('1:02:03'), 3723);
  assert.equal(toSeconds(' 10:05:30 '), 36330);

  assert.equal(toSeconds('0:60'), null);
  assert.equal(toSeconds('1:60:00'), null);
  assert.equal(toSeconds('1:2:3'), null);
  assert.equal(toSeconds('0:00:99'), null);
  assert.equal(toSeconds('-1:00'), null);
  assert.equal(toSeconds(''), null);
  assert.equal(toSeconds(/** @type {any} */ (42)), null);

  assert.equal(fromSeconds(0), '0:00');
  assert.equal(fromSeconds(5), '0:05');
  assert.equal(fromSeconds(75.9), '1:15');
  assert.equal(fromSeconds(75, { padMinutes: true }), '01:15');
  assert.equal(fromSeconds(3599), '59:59');
  assert.equal(fromSeconds(3600), '1:00:00');
  assert.equal(fromSeconds(3723), '1:02:03');
  assert.equal(fromSeconds(0, { forceHours: true }), '0:00:00');
  assert.throws(() => fromSeconds(-1), RangeError);
  assert.throws(() => fromSeconds(Number.NaN), RangeError);
});

test('parses all supported chapter formats in source order', () => {
  const desc = [
    'Welcome to the walkthrough.',
    '0:00 Intro',
    '00:15 Getting started',
    '0:30 - First example',
    '0:45 | Pipe separator',
    '(1:00) Parentheses',
    '[1:15] Square brackets',
    'Intro after label 1:30',
    'Label with dash - 1:45',
    'Label with pipe | 2:00',
    'Label with parens (2:15)',
    '- 2:30 Bulleted chapter',
    '1:02:03 Hour mark title',
  ].join('\n');

  const chapters = parseChapters(desc);
  assert.equal(chapters.length, 12);
  assert.deepEqual(chapters[0], { timestamp: '0:00', seconds: 0, label: 'Intro', line: 2 });
  assert.deepEqual(chapters[1], { timestamp: '00:15', seconds: 15, label: 'Getting started', line: 3 });
  assert.deepEqual(chapters[2], { timestamp: '0:30', seconds: 30, label: 'First example', line: 4 });
  assert.deepEqual(chapters[3], { timestamp: '0:45', seconds: 45, label: 'Pipe separator', line: 5 });
  assert.deepEqual(chapters[4], { timestamp: '1:00', seconds: 60, label: 'Parentheses', line: 6 });
  assert.deepEqual(chapters[5], { timestamp: '1:15', seconds: 75, label: 'Square brackets', line: 7 });
  assert.deepEqual(chapters[6], { timestamp: '1:30', seconds: 90, label: 'Intro after label', line: 8 });
  assert.deepEqual(chapters[7], { timestamp: '1:45', seconds: 105, label: 'Label with dash', line: 9 });
  assert.deepEqual(chapters[8], { timestamp: '2:00', seconds: 120, label: 'Label with pipe', line: 10 });
  assert.deepEqual(chapters[9], { timestamp: '2:15', seconds: 135, label: 'Label with parens', line: 11 });
  assert.deepEqual(chapters[10], { timestamp: '2:30', seconds: 150, label: 'Bulleted chapter', line: 12 });
  assert.deepEqual(chapters[11], { timestamp: '1:02:03', seconds: 3723, label: 'Hour mark title', line: 13 });
});

test('handles CRLF, tabs, colons in labels, empty labels, and ignores times inside URLs', () => {
  const desc = [
    'Watch the full stream: https://example.com/watch?t=01:30',
    'Archive link https://youtu.be/abc123?t=1:02:03',
    'Local mirror http://localhost:8080/0:00 and www.example.com/live/0:30',
    'Published 2026-12-11T10:30:00Z in 16:9 at 9:00 AM',
    '0:00:99 Not a valid timestamp',
    '0:00\tPart 1: Setup',
    '\t0:20:\tPart 2: Build: Fast',
    'Step 3: Deploy: 0:45',
    '1:10 Intro see https://example.com/docs/1:20',
    '1:30',
    '1:45 -5% Discount demo',
    '(2:00) -',
  ].join('\r\n');

  const chapters = parseChapters(desc);
  assert.equal(chapters.length, 7);
  assert.deepEqual(chapters[0], { timestamp: '0:00', seconds: 0, label: 'Part 1: Setup', line: 6 });
  assert.deepEqual(chapters[1], { timestamp: '0:20', seconds: 20, label: 'Part 2: Build: Fast', line: 7 });
  assert.deepEqual(chapters[2], { timestamp: '0:45', seconds: 45, label: 'Step 3: Deploy', line: 8 });
  assert.deepEqual(chapters[3], {
    timestamp: '1:10',
    seconds: 70,
    label: 'Intro see https://example.com/docs/1:20',
    line: 9,
  });
  assert.deepEqual(chapters[4], { timestamp: '1:30', seconds: 90, label: '', line: 10 });
  assert.deepEqual(chapters[5], { timestamp: '1:45', seconds: 105, label: '-5% Discount demo', line: 11 });
  assert.deepEqual(chapters[6], { timestamp: '2:00', seconds: 120, label: '', line: 12 });
});

test('validates official YouTube chapter rules and edge cases', () => {
  const valid = validateChapters('0:00 Intro\n0:10 Setup\n0:20 Wrap', { videoLengthSeconds: 30 });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.issues, []);

  const tooFew = validateChapters('0:00 Intro\n0:15 End');
  assert.equal(tooFew.ok, false);
  assert.ok(tooFew.issues.some((i) => i.code === 'TOO_FEW_CHAPTERS' && i.severity === 'error'));

  const empty = validateChapters('');
  assert.equal(empty.ok, false);
  assert.ok(empty.issues.some((i) => i.code === 'TOO_FEW_CHAPTERS' && i.line === null));

  const badStart = validateChapters('0:05 Late start\n0:20 Middle\n0:40 End');
  assert.equal(badStart.ok, false);
  assert.ok(badStart.issues.some((i) => i.code === 'FIRST_CHAPTER_NOT_ZERO' && i.line === 1));

  const shortGap = validateChapters('0:00 Intro\n0:09 Too early\n0:30 End');
  assert.equal(shortGap.ok, false);
  assert.ok(shortGap.issues.some((i) => i.code === 'CHAPTER_TOO_SHORT' && i.line === 1));

  const outOfOrder = validateChapters('0:00 Intro\n0:40 Middle\n0:20 Earlier');
  assert.equal(outOfOrder.ok, false);
  assert.ok(outOfOrder.issues.some((i) => i.code === 'OUT_OF_ORDER' && i.line === 3));

  const dup = validateChapters('0:00 Intro\n0:00 Duplicate\n0:30 End');
  assert.equal(dup.ok, false);
  assert.ok(dup.issues.some((i) => i.code === 'DUPLICATE_TIMESTAMP' && i.line === 2));
  assert.equal(dup.issues.some((i) => i.code === 'CHAPTER_TOO_SHORT'), false);

  const emptyLabel = validateChapters('0:00\n0:20 Body\n0:40 Outro');
  assert.equal(emptyLabel.ok, true);
  assert.ok(emptyLabel.issues.some((i) => i.code === 'EMPTY_LABEL' && i.severity === 'warning' && i.line === 1));
});

test('validates chapters against videoLengthSeconds and accepts chapter arrays', () => {
  const pastEnd = validateChapters(
    [
      { seconds: 0, label: 'Intro' },
      { seconds: 30, label: 'Demo' },
      { seconds: 120, label: 'Past end' },
    ],
    { videoLengthSeconds: 100 },
  );
  assert.equal(pastEnd.ok, false);
  assert.ok(pastEnd.issues.some((i) => i.code === 'TIMESTAMP_PAST_VIDEO_END'));
  assert.equal(pastEnd.issues.some((i) => i.code === 'FINAL_CHAPTER_TOO_SHORT'), false);

  const shortFinal = validateChapters('0:00 Intro\n0:30 Middle\n1:00 Outro', { videoLengthSeconds: 69 });
  assert.equal(shortFinal.ok, false);
  assert.ok(shortFinal.issues.some((i) => i.code === 'FINAL_CHAPTER_TOO_SHORT' && i.line === 3));

  const exactEnd = validateChapters('0:00 Intro\n0:30 Middle\n1:00 Outro', { videoLengthSeconds: 60 });
  assert.equal(exactEnd.ok, false);
  assert.ok(exactEnd.issues.some((i) => i.code === 'FINAL_CHAPTER_TOO_SHORT' && i.line === 3));

  const exactTen = validateChapters('0:00 Intro\n0:30 Middle\n1:00 Outro', { videoLengthSeconds: 70 });
  assert.equal(exactTen.ok, true);

  assert.throws(() => validateChapters('0:00 A\n0:15 B\n0:30 C', { videoLengthSeconds: -5 }), RangeError);
});

test('trims preview on word boundaries and never cuts mid-URL', () => {
  assert.equal(DEFAULT_PREVIEW_CHARS, 125);
  assert.equal(preview('Short intro line.'), 'Short intro line.');
  assert.equal(preview('Hello world from YouTube chapters', { chars: 15 }), 'Hello world');
  assert.equal(
    preview('Read the full guide at https://example.com/very/long/documentation/path now', { chars: 35 }),
    'Read the full guide at',
  );
  assert.equal(preview('https://example.com/very/long/path/without/prefix extra', { chars: 20 }), '');
  assert.equal(preview('See https://example.com/ok more words', { chars: 26 }), 'See https://example.com/ok');
  assert.equal(
    preview('First sentence here.\r\nSecond sentence follows shortly.', { chars: 28, ellipsis: '...' }),
    'First sentence here....',
  );
  assert.throws(() => preview('Hello', { chars: -1 }), RangeError);
});

test('lints full descriptions for length, angle brackets, hashtags, links, chapters, and preview', () => {
  assert.equal(MAX_DESCRIPTION_CHARS, 5000);
  assert.equal(MIN_CHAPTERS, 3);
  assert.equal(MIN_CHAPTER_DURATION_SECONDS, 10);
  assert.equal(MAX_HASHTAGS, 60);
  assert.equal(MAX_TITLE_HASHTAGS, 3);

  const goodText = [
    'Build a clean YouTube description validator in plain JavaScript.',
    'Docs: https://example.com/docs#section-1 and (https://en.wikipedia.org/wiki/YouTube_(service)).',
    '0:00 Intro',
    '0:30 Demo',
    '1:15 Summary',
    'C# and item#2 stay plain text. #YouTube #JavaScript #Creators #NodeJS',
  ].join('\n');

  const res = checkDescription(goodText, { videoLengthSeconds: 120, previewChars: 40 });
  assert.equal(res.ok, true);
  assert.equal(res.chars, goodText.length);
  assert.equal(res.remaining, 5000 - goodText.length);
  assert.deepEqual(res.issues, []);
  assert.equal(res.chapters.length, 3);
  assert.deepEqual(res.hashtags, ['#YouTube', '#JavaScript', '#Creators', '#NodeJS']);
  assert.equal(res.hashtagCount, 4);
  assert.deepEqual(res.titleHashtags, ['#YouTube', '#JavaScript', '#Creators']);
  assert.deepEqual(res.links, [
    'https://example.com/docs#section-1',
    'https://en.wikipedia.org/wiki/YouTube_(service)',
  ]);
  assert.equal(res.linkCount, 2);
  assert.equal(res.preview, 'Build a clean YouTube description');

  // Plain description without chapters is valid
  const noChapters = checkDescription('Just a short description with no timestamps.');
  assert.equal(noChapters.ok, true);
  assert.deepEqual(noChapters.chapters, []);
  assert.deepEqual(noChapters.issues, []);

  // Exact 5,000 characters passes; 5,001 fails
  const atLimit = checkDescription('a'.repeat(5000));
  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.remaining, 0);

  const overLimit = checkDescription('a'.repeat(5001));
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.remaining, -1);
  assert.ok(overLimit.issues.some((i) => i.code === 'DESCRIPTION_TOO_LONG' && i.severity === 'error'));

  // Angle brackets are rejected as errors with line numbers
  const brackets = checkDescription('Line one\nUse <tag> here\nLine three > two');
  assert.equal(brackets.ok, false);
  const bracketIssues = brackets.issues.filter((i) => i.code === 'DISALLOWED_ANGLE_BRACKET');
  assert.equal(bracketIssues.length, 2);
  assert.equal(bracketIssues[0].line, 2);
  assert.equal(bracketIssues[1].line, 3);

  // 60 hashtags OK; 61 triggers warning and clears titleHashtags
  const sixtyTags = Array.from({ length: 60 }, (_, i) => `#tag${i + 1}`).join(' ');
  const atTagLimit = checkDescription(sixtyTags);
  assert.equal(atTagLimit.hashtagCount, 60);
  assert.equal(atTagLimit.issues.length, 0);
  assert.deepEqual(atTagLimit.titleHashtags, ['#tag1', '#tag2', '#tag3']);

  const sixtyOneTags = `${sixtyTags}\n#tag61`;
  const overTags = checkDescription(sixtyOneTags);
  assert.equal(overTags.ok, true);
  assert.equal(overTags.hashtagCount, 61);
  assert.deepEqual(overTags.titleHashtags, []);
  assert.ok(overTags.issues.some((i) => i.code === 'TOO_MANY_HASHTAGS' && i.severity === 'warning' && i.line === 2));

  assert.deepEqual(extractHashtags('https://example.com/#frag #real'), ['#real']);
  assert.deepEqual(extractLinks('Use https:// alone or http://a.example/path, ok!'), ['http://a.example/path']);
});

test('formats chapters cleanly and switches to h:mm:ss only when any chapter reaches one hour', () => {
  const shortFormatted = formatChapters([
    { seconds: 0, label: 'Intro' },
    { seconds: 75, label: 'Demo' },
    { seconds: 3599, label: 'Wrap up' },
  ]);
  assert.equal(shortFormatted, '0:00 Intro\n1:15 Demo\n59:59 Wrap up');

  const customSep = formatChapters(
    [
      { seconds: 0, label: 'Intro' },
      { seconds: 30, label: '' },
    ],
    { separator: ' - ' },
  );
  assert.equal(customSep, '0:00 - Intro\n0:30');

  const hourFormatted = formatChapters([
    { seconds: 0, label: 'Intro' },
    { seconds: 75, label: 'Setup' },
    { seconds: 3600, label: 'One hour mark' },
    { seconds: 3723, label: 'Deep dive' },
  ]);
  assert.equal(hourFormatted, '0:00:00 Intro\n0:01:15 Setup\n1:00:00 One hour mark\n1:02:03 Deep dive');

  // Round-trip through parseChapters and validateChapters
  const reparsed = validateChapters(hourFormatted, { videoLengthSeconds: 4000 });
  assert.equal(reparsed.ok, true);
  assert.equal(reparsed.chapters.length, 4);
  assert.equal(reparsed.chapters[3].seconds, 3723);

  assert.equal(formatChapters([]), '');
  assert.throws(() => formatChapters([{ seconds: -10, label: 'Bad' }]), RangeError);
});
