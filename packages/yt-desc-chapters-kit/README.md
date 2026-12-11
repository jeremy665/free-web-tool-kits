# yt-desc-chapters-kit

Parse YouTube chapter timestamps, validate descriptions against YouTube's documented rules, extract hashtags and links, trim collapsed previews on word boundaries, and format chapter lists.
Zero dependencies. ESM for Node 18+.

Browser version: https://youtubedescriptiongenerator.com

## Install

```bash
npm install yt-desc-chapters-kit
```

## Usage

```js
import { checkDescription, formatChapters } from 'yt-desc-chapters-kit';

const chapters = formatChapters([
  { seconds: 0, label: 'Intro' },
  { seconds: 45, label: 'Checklist' },
  { seconds: 150, label: 'Deploy' },
]);
const desc = `Release checklist walkthrough. Docs: https://example.com/docs\n\n${chapters}\n\n#YouTube #DevTools`;
const report = checkDescription(desc, { videoLengthSeconds: 240 });
console.log(report.ok, report.remaining, report.chapters.length, report.preview);
```

## API

| Export | Purpose |
| --- | --- |
| `parseChapters(text)` | Finds chapter lines anywhere in a description (`0:00 Intro`, `00:00 Intro`, `0:00 - Intro`, `0:00 \| Intro`, `(0:00) Intro`, `[0:00] Intro`, `1:02:03 Title`, `Intro 0:00`), returning `{ timestamp, seconds, label, line }[]` in source order while ignoring timestamps inside URLs. |
| `validateChapters(chaptersOrText, options?)` | Validates chapters against YouTube's chapter-bar rules plus duplicate timestamps, empty labels, timestamps past `videoLengthSeconds`, and final chapters shorter than 10 seconds. Returns `{ ok, chapters, issues }`. |
| `checkDescription(text, options?)` | Runs one full lint pass returning `{ ok, chars, remaining, issues, chapters, hashtags, hashtagCount, titleHashtags, links, linkCount, preview }`. |
| `preview(text, options?)` | Trims text for the collapsed area before `...more` using `{ chars = 125, ellipsis = '' }`, cutting on a word boundary and never mid-URL. |
| `formatChapters(list, options?)` | Formats `[{ seconds, label }]` into lines (`0:00 Intro`) using `h:mm:ss` only when any chapter is at or past one hour, with configurable `{ separator = ' ' }`. |
| `toSeconds(ts)` / `fromSeconds(n, options?)` | Converts between timestamp strings (`m:ss`, `h:mm:ss`) and integer seconds. |
| `extractHashtags(text)` / `extractLinks(text)` | Extracts description hashtags (ignoring URL fragments) and HTTP/HTTPS URLs in source order. |

## Rules and sources

Every platform rule encoded in this package was checked against YouTube's official Help Center and Data API documentation on 2026-12-11:

- **First chapter starts at `00:00`, at least 3 timestamps in ascending order, minimum 10 seconds per chapter:** Video Chapters - YouTube Help (`https://support.google.com/youtube/answer/9884579`, checked 2026-12-11).
- **Maximum 5,000 characters in a description:** Tips for video descriptions - YouTube Help (`https://support.google.com/youtube/answer/12948449`, checked 2026-12-11) and YouTube Data API v3 `videos` resource `snippet.description` (`https://developers.google.com/youtube/v3/docs/videos`, checked 2026-12-11).
- **Angle brackets (`<` and `>`) rejected in descriptions:** YouTube Data API v3 `videos` resource `snippet.description` ("any valid UTF-8 characters except `<` and `>`", `https://developers.google.com/youtube/v3/docs/videos`, checked 2026-12-11).
- **More than 60 hashtags causes YouTube to ignore all hashtags; up to 3 hashtags from the description can appear near the video title; no spaces in hashtags:** Find playlists and videos using hashtags - YouTube Help (`https://support.google.com/youtube/answer/6390658`, checked 2026-12-11).
- **Collapsed preview before `...more` has no fixed YouTube character count:** Tips for video descriptions - YouTube Help notes that viewers see only the first few lines before clicking "Show more" on desktop or "more" on mobile (`https://support.google.com/youtube/answer/12948449`, checked 2026-12-11). `preview()` therefore defaults to a conservative 125 characters and accepts `{ chars }` so callers can match their own layout.

## Limits

- `preview()` uses a character budget rather than font-metric pixel wrapping; actual truncation on YouTube varies by device, screen width, language, and line breaks.
- Character counts use JavaScript UTF-16 string length (`text.length`), matching browser textarea counters; multi-code-unit characters count as 2 units.
- Any non-URL line that starts or ends with a standalone timestamp is parsed as a chapter line (including trailing-time prose lines such as `Runtime: 1:02:03`).
- Passing this linter checks text syntax only. YouTube also requires channel eligibility (such as Advanced Features and no active strikes) for chapters and clickable description links to appear in YouTube UIs.

## License

MIT
