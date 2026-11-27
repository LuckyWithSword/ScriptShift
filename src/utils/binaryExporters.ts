import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type {
  DownloadOption,
  ExportFormat,
  ScriptSettings,
} from '../types/script';
import { ALL_EXPORT_FORMATS, FONT_SIZE_PT } from '../types/script';
import {
  generateMarkdown,
  generateSrt,
  generateStandaloneHtml,
  generateTxt,
  needsComplexShaping,
} from './converters';
import { normalizeLines, sanitizeFileName } from './scriptParser';

const yieldToMain = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

let cachedNotoFonts: Promise<{ regular: string; bold: string } | null> | null =
  null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Loads bundled Noto Sans TTF fonts from /fonts/ so jsPDF genuinely embeds
 * Noto Sans for clean, selectable Unicode text (works offline via PWA cache).
 */
async function loadNotoSansBase64(): Promise<{
  regular: string;
  bold: string;
} | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  if (!cachedNotoFonts) {
    cachedNotoFonts = (async () => {
      try {
        const [regRes, boldRes] = await Promise.all([
          fetch('/fonts/NotoSans-Regular.ttf'),
          fetch('/fonts/NotoSans-Bold.ttf'),
        ]);
        if (!regRes.ok || !boldRes.ok) return null;
        const [regBuf, boldBuf] = await Promise.all([
          regRes.arrayBuffer(),
          boldRes.arrayBuffer(),
        ]);
        return {
          regular: arrayBufferToBase64(regBuf),
          bold: arrayBufferToBase64(boldBuf),
        };
      } catch {
        return null;
      }
    })();
  }
  return cachedNotoFonts;
}

/**
 * Generates a PDF Blob using jsPDF with Noto Sans.
 * - Embeds Noto Sans TTF directly into jsPDF for selectable vector text.
 * - Automatically switches to HarfBuzz-shaped Canvas 2D pagination using Noto Sans,
 *   Noto Sans Devanagari, Noto Sans Bengali, and emoji fonts whenever Hindi, Bengali,
 *   or emojis are present so Indic ligatures and emojis render accurately.
 */
export async function generatePdfBlob(
  text: string,
  settings: ScriptSettings
): Promise<Blob> {
  const combined = `${settings.title}\n${settings.author}\n${text}`;
  const lines = normalizeLines(text);

  if (typeof document !== 'undefined' && needsComplexShaping(combined)) {
    return generateShapedUnicodePdf(lines, settings);
  }

  return generateEmbeddedNotoPdf(lines, settings);
}

async function generateEmbeddedNotoPdf(
  lines: string[],
  settings: ScriptSettings
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const noto = await loadNotoSansBase64();
  let fontFamily = 'helvetica';
  if (noto) {
    doc.addFileToVFS('NotoSans-Regular.ttf', noto.regular);
    doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
    doc.addFileToVFS('NotoSans-Bold.ttf', noto.bold);
    doc.addFont('NotoSans-Bold.ttf', 'NotoSans', 'bold');
    fontFamily = 'NotoSans';
  }

  const baseSize = FONT_SIZE_PT[settings.fontSize];
  const lineHeight = baseSize * 1.55;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 64;
  const marginTop = 68;
  const marginBottom = 64;
  const contentWidth = pageWidth - marginX * 2;

  let y = marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  if (settings.title.trim()) {
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(Math.round(baseSize * 1.6));
    doc.setTextColor(28, 29, 32);
    const titleLines = doc.splitTextToSize(settings.title.trim(), contentWidth);
    ensureSpace(titleLines.length * baseSize * 1.8);
    doc.text(titleLines, marginX, y);
    y += titleLines.length * baseSize * 1.8 + 4;
  }

  if (settings.author.trim()) {
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(baseSize);
    doc.setTextColor(102, 106, 115);
    doc.text(`By ${settings.author.trim()}`, marginX, y);
    y += lineHeight * 1.6;
  } else if (settings.title.trim()) {
    y += lineHeight * 0.7;
  }

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(baseSize);
  doc.setTextColor(28, 29, 32);

  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && i % 200 === 0) {
      await yieldToMain();
    }
    const line = lines[i];
    if (!line.trim()) {
      y += lineHeight * 0.7;
      continue;
    }

    const wrapped = doc.splitTextToSize(line, contentWidth);
    for (const seg of wrapped) {
      ensureSpace(lineHeight);
      doc.text(seg, marginX, y);
      y += lineHeight;
    }
  }

  return doc.output('blob');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const words = text.split(' ');
  const out: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) out.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let segment = '';
        for (const ch of Array.from(word)) {
          if (ctx.measureText(segment + ch).width > maxWidth && segment) {
            out.push(segment);
            segment = ch;
          } else {
            segment += ch;
          }
        }
        current = segment;
      } else {
        current = word;
      }
    }
  }

  if (current) out.push(current);
  return out.length > 0 ? out : [''];
}

async function generateShapedUnicodePdf(
  lines: string[],
  settings: ScriptSettings
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pageWidthPt = 612;
  const pageHeightPt = 792;
  const scale = 2;
  const fontFamily =
    '"Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "DM Sans", system-ui, sans-serif';
  const baseSize = FONT_SIZE_PT[settings.fontSize];
  const lineHeight = baseSize * 1.62;
  const marginX = 60;
  const marginTop = 66;
  const marginBottom = 60;
  const contentWidth = pageWidthPt - marginX * 2;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const canvas = document.createElement('canvas');
  canvas.width = pageWidthPt * scale;
  canvas.height = pageHeightPt * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return generateEmbeddedNotoPdf(lines, settings);
  }

  let pageIndex = 0;
  let y = marginTop;

  const initPage = () => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageWidthPt, pageHeightPt);
    ctx.fillStyle = '#1C1D20';
    ctx.textBaseline = 'alphabetic';
    y = marginTop;
  };

  const commitPage = async () => {
    const imgData = canvas.toDataURL('image/png');
    if (pageIndex > 0) doc.addPage();
    doc.addImage(imgData, 'PNG', 0, 0, pageWidthPt, pageHeightPt, undefined, 'FAST');
    pageIndex++;
    await yieldToMain();
  };

  const ensureSpace = async (needed: number) => {
    if (y + needed > pageHeightPt - marginBottom) {
      await commitPage();
      initPage();
    }
  };

  initPage();

  if (settings.title.trim()) {
    const titleSize = Math.round(baseSize * 1.6);
    ctx.font = `600 ${titleSize}px ${fontFamily}`;
    ctx.fillStyle = '#1C1D20';
    const titleLines = wrapCanvasText(ctx, settings.title.trim(), contentWidth);
    for (const tl of titleLines) {
      await ensureSpace(titleSize * 1.35);
      ctx.font = `600 ${titleSize}px ${fontFamily}`;
      ctx.fillStyle = '#1C1D20';
      ctx.fillText(tl, marginX, y);
      y += titleSize * 1.35;
    }
    y += 4;
  }

  if (settings.author.trim()) {
    ctx.font = `400 ${baseSize}px ${fontFamily}`;
    ctx.fillStyle = '#666A73';
    await ensureSpace(lineHeight);
    ctx.fillText(`By ${settings.author.trim()}`, marginX, y);
    y += lineHeight * 1.5;
  } else if (settings.title.trim()) {
    y += lineHeight * 0.6;
  }

  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && i % 150 === 0) {
      await yieldToMain();
    }
    const line = lines[i];
    if (!line.trim()) {
      y += lineHeight * 0.7;
      continue;
    }

    ctx.font = `400 ${baseSize}px ${fontFamily}`;
    ctx.fillStyle = '#1C1D20';
    const wrapped = wrapCanvasText(ctx, line, contentWidth);
    for (const seg of wrapped) {
      await ensureSpace(lineHeight);
      ctx.font = `400 ${baseSize}px ${fontFamily}`;
      ctx.fillStyle = '#1C1D20';
      ctx.fillText(seg, marginX, y);
      y += lineHeight;
    }
  }

  await commitPage();
  return doc.output('blob');
}

/**
 * Generates a native UTF-8 DOCX Blob using the `docx` library with Noto Sans.
 */
export async function generateDocxBlob(
  text: string,
  settings: ScriptSettings
): Promise<Blob> {
  const lines = normalizeLines(text);
  const halfPt = FONT_SIZE_PT[settings.fontSize] * 2;
  const font = 'Noto Sans';
  const paragraphs: Paragraph[] = [];

  if (settings.title.trim()) {
    paragraphs.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: settings.title.trim(),
            font,
            bold: true,
            size: Math.round(halfPt * 1.6),
          }),
        ],
      })
    );
  }

  if (settings.author.trim()) {
    paragraphs.push(
      new Paragraph({
        spacing: { after: 280 },
        children: [
          new TextRun({
            text: `By ${settings.author.trim()}`,
            font,
            color: '666A73',
            size: halfPt,
          }),
        ],
      })
    );
  }

  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && i % 250 === 0) {
      await yieldToMain();
    }
    const line = lines[i];
    if (!line.trim()) {
      paragraphs.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      continue;
    }
    paragraphs.push(
      new Paragraph({
        spacing: { after: 120, line: 300 },
        children: [
          new TextRun({
            text: line,
            font,
            size: halfPt,
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: settings.author.trim() || 'ScriptShift',
    title: settings.title.trim() || 'Script',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
          },
        },
        children: paragraphs,
      },
    ],
  });

  return Packer.toBlob(doc);
}

async function generateFormatBlob(
  format: ExportFormat,
  text: string,
  settings: ScriptSettings
): Promise<Blob> {
  switch (format) {
    case 'txt':
      return new Blob([generateTxt(text, settings)], {
        type: 'text/plain;charset=utf-8',
      });
    case 'md':
      return new Blob([generateMarkdown(text, settings)], {
        type: 'text/markdown;charset=utf-8',
      });
    case 'html':
      return new Blob([generateStandaloneHtml(text, settings)], {
        type: 'text/html;charset=utf-8',
      });
    case 'srt':
      return new Blob([generateSrt(text)], {
        type: 'application/x-subrip;charset=utf-8',
      });
    case 'pdf':
      return generatePdfBlob(text, settings);
    case 'docx':
      return generateDocxBlob(text, settings);
  }
}

export async function downloadScript(
  option: DownloadOption,
  text: string,
  settings: ScriptSettings
): Promise<string> {
  const stem = sanitizeFileName(settings.fileName, settings.title);

  if (option === 'all') {
    const zip = new JSZip();
    for (const fmt of ALL_EXPORT_FORMATS) {
      const blob = await generateFormatBlob(fmt, text, settings);
      zip.file(`${stem}.${fmt}`, blob);
      await yieldToMain();
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const zipName = `${stem}.zip`;
    saveAs(zipBlob, zipName);
    return zipName;
  }

  const fileName = `${stem}.${option}`;
  const blob = await generateFormatBlob(option, text, settings);
  saveAs(blob, fileName);
  return fileName;
}
