import JSZip from 'jszip';

/**
 * Generates a clean, filesystem-safe filename stem (no extension).
 */
export function sanitizeFileName(raw: string, fallbackTitle?: string): string {
  const candidate = (raw || fallbackTitle || '').trim();
  if (!candidate) return 'my-script';

  const cleaned = candidate
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80);

  return cleaned || 'my-script';
}

export function decodeXmlEntities(text: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
  };

  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#([0-9]+);/g, (_, dec) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(
      /&(amp|lt|gt|quot|#39|apos|nbsp);/g,
      (match) => named[match] ?? match
    );
}

/**
 * Extracts text paragraphs from OOXML word/document.xml.
 */
export function extractTextFromDocxXml(xml: string): string {
  const paragraphs: string[] = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pContent = pMatch[1];
    let pText = '';
    const tokenRegex =
      /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:br\b[^>]*\/>|<w:tab\b[^>]*\/>/g;
    let tMatch: RegExpExecArray | null;

    while ((tMatch = tokenRegex.exec(pContent)) !== null) {
      if (tMatch[0].startsWith('<w:br')) {
        pText += '\n';
      } else if (tMatch[0].startsWith('<w:tab')) {
        pText += '\t';
      } else if (tMatch[1] !== undefined) {
        pText += decodeXmlEntities(tMatch[1]);
      }
    }
    paragraphs.push(pText);
  }

  return paragraphs.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Reads an uploaded .txt, .md, or .docx File into plain text.
 */
export async function importScriptFile(file: File): Promise<{
  text: string;
  suggestedFileName: string;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const baseName = file.name.replace(/\.[^.]+$/, '');
  const suggestedFileName = sanitizeFileName(baseName);

  if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
    const text = await file.text();
    return { text, suggestedFileName };
  }

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) {
      throw new Error('Could not read document content from this .docx file.');
    }
    const xml = await docXmlFile.async('string');
    const text = extractTextFromDocxXml(xml);
    return { text, suggestedFileName };
  }

  throw new Error('Please upload a .txt, .md, or .docx file.');
}

/**
 * Normalizes line endings into clean lines.
 */
export function normalizeLines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

export interface ScriptStats {
  words: number;
  readingMinutes: number;
}

/**
 * Computes word count and approximate reading time in minutes (~180 wpm).
 * Works cleanly with English, Hindi, Bengali, and emojis.
 */
export function computeScriptStats(text: string): ScriptStats {
  const trimmed = text.trim();
  if (!trimmed) {
    return { words: 0, readingMinutes: 0 };
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(words / 180));
  return { words, readingMinutes };
}
