import { marked } from 'marked';
import type { ScriptSettings } from '../types/script';
import { FONT_SIZE_PT } from '../types/script';
import { normalizeLines } from './scriptParser';

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Detects scripts that require HarfBuzz OpenType shaping or color emoji rendering
 * (e.g., Devanagari/Hindi, Bengali, emojis/astral planes, Arabic, CJK) which raw
 * jsPDF text streams cannot shape accurately.
 */
export function needsComplexShaping(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    // Surrogate pairs (emojis & supplementary planes)
    if (code >= 0xd800 && code <= 0xdfff) return true;
    // Indic scripts (Devanagari 0900-097F, Bengali 0980-09FF, etc.), Arabic, Thai, CJK, Dingbats/Symbols
    if (code >= 0x0590 && code < 0x1e00) return true;
    if (code >= 0x2600 && code <= 0x27bf) return true;
    if (code >= 0x2e80) return true;
  }
  return false;
}

export function generateTxt(text: string, settings: ScriptSettings): string {
  const header: string[] = [];
  if (settings.title.trim()) {
    header.push(settings.title.trim());
  }
  if (settings.author.trim()) {
    header.push(`By ${settings.author.trim()}`);
  }
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trimEnd();
  if (header.length === 0) return `${normalized}\n`;
  return `${header.join('\n')}\n\n${normalized}\n`;
}

export function generateMarkdown(
  text: string,
  settings: ScriptSettings
): string {
  const parts: string[] = [];
  if (settings.title.trim()) {
    parts.push(`# ${settings.title.trim()}`);
  }
  if (settings.author.trim()) {
    parts.push(`*By ${settings.author.trim()}*`);
  }
  if (parts.length > 0) {
    parts.push('---');
  }
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trimEnd();
  parts.push(normalized);
  return `${parts.join('\n\n')}\n`;
}

export function generateStandaloneHtml(
  text: string,
  settings: ScriptSettings
): string {
  const titleText = settings.title.trim() || 'Script';
  const fontSizePt = FONT_SIZE_PT[settings.fontSize];

  const md = generateMarkdown(text, settings);
  // Escape raw HTML in user script so output is safe while keeping Unicode intact
  const safeMd = md.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const bodyHtml = marked.parse(safeMd, {
    breaks: true,
    gfm: true,
    async: false,
  }) as string;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(titleText)}</title>
  <style>
    body {
      margin: 0;
      padding: 40px 20px;
      background: #F7F7F5;
      color: #1C1D20;
      font-family: "DM Sans", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif;
      font-size: ${fontSizePt}pt;
      line-height: 1.65;
    }
    main {
      max-width: 720px;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 40px 48px;
      border-radius: 16px;
      border: 1px solid #E6E6E2;
    }
    h1 { font-size: 1.7em; margin: 0 0 0.35em; line-height: 1.25; }
    h2 { font-size: 1.3em; margin: 1.5em 0 0.5em; }
    h3 { font-size: 1.1em; margin: 1.3em 0 0.45em; }
    p { margin: 0 0 1em; }
    hr { border: 0; border-top: 1px solid #E6E6E2; margin: 1.5em 0; }
    @media (max-width: 600px) {
      body { padding: 16px; }
      main { padding: 24px 20px; }
    }
  </style>
</head>
<body>
  <main>
${bodyHtml}
  </main>
</body>
</html>
`;
}

export function formatSrtTimestamp(totalMs: number): string {
  const clamped = Math.max(0, Math.round(totalMs));
  const hours = Math.floor(clamped / 3_600_000);
  const minutes = Math.floor((clamped % 3_600_000) / 60_000);
  const seconds = Math.floor((clamped % 60_000) / 1000);
  const ms = clamped % 1000;

  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ':' +
    String(seconds).padStart(2, '0') +
    ',' +
    String(ms).padStart(3, '0')
  );
}

function splitIntoSubtitleChunks(text: string, maxCharsPerLine = 42): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks: string[] = [];
  let line1 = '';
  let line2 = '';

  const flush = () => {
    if (line1 && line2) {
      chunks.push(`${line1}\n${line2}`);
    } else if (line1) {
      chunks.push(line1);
    }
    line1 = '';
    line2 = '';
  };

  for (const word of words) {
    const wordLen = Array.from(word).length;
    if (!line1) {
      line1 = word;
    } else if (Array.from(line1).length + 1 + wordLen <= maxCharsPerLine) {
      line1 += ' ' + word;
    } else if (!line2) {
      line2 = word;
    } else if (Array.from(line2).length + 1 + wordLen <= maxCharsPerLine) {
      line2 += ' ' + word;
    } else {
      flush();
      line1 = word;
    }
  }
  flush();

  return chunks;
}

/**
 * Generates timed UTF-8 SRT subtitles, properly splitting Hindi/Bengali/Latin sentences.
 */
export function generateSrt(text: string): string {
  const lines = normalizeLines(text);
  const cues: string[] = [];

  for (const rawLine of lines) {
    const clean = rawLine.replace(/^#{1,3}\s+/, '').trim();
    if (!clean) continue;

    const sentences = clean
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      cues.push(...splitIntoSubtitleChunks(sentence, 42));
    }
  }

  let cursorMs = 0;
  const gapMs = 120;
  const entries: string[] = [];

  cues.forEach((cue, index) => {
    const charCount = Array.from(cue.replace(/\n/g, ' ')).length;
    const durationMs = Math.min(
      6500,
      Math.max(1400, Math.round((charCount / 16) * 1000))
    );
    const startMs = cursorMs;
    const endMs = startMs + durationMs;

    entries.push(
      `${index + 1}\n${formatSrtTimestamp(startMs)} --> ${formatSrtTimestamp(endMs)}\n${cue}`
    );

    cursorMs = endMs + gapMs;
  });

  return entries.join('\n\n') + (entries.length > 0 ? '\n' : '');
}
