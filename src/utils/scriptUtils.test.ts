import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, FONT_SIZE_PT } from '../types/script';
import {
  computeScriptStats,
  extractTextFromDocxXml,
  sanitizeFileName,
} from './scriptParser';
import {
  formatSrtTimestamp,
  generateMarkdown,
  generateSrt,
  generateStandaloneHtml,
  generateTxt,
  needsComplexShaping,
} from './converters';

test('computeScriptStats counts words and estimates reading minutes for multilingual text', () => {
  assert.deepEqual(computeScriptStats(''), { words: 0, readingMinutes: 0 });
  assert.deepEqual(computeScriptStats('   \n  '), { words: 0, readingMinutes: 0 });
  const multi = computeScriptStats('नमस्ते दोस्तों! নমস্কার বন্ধুরা! 🎬');
  assert.equal(multi.words, 5);
  assert.equal(multi.readingMinutes, 1);

  const longText = Array.from({ length: 360 }, () => 'word').join(' ');
  assert.deepEqual(computeScriptStats(longText), { words: 360, readingMinutes: 2 });
});

test('sanitizeFileName cleans filenames and falls back to title or my-script', () => {
  assert.equal(sanitizeFileName('', ''), 'my-script');
  assert.equal(sanitizeFileName('', 'Morning Reel'), 'Morning-Reel');
  assert.equal(sanitizeFileName('My: Draft / v1?', ''), 'My-Draft-v1');
  assert.equal(sanitizeFileName('हिंदी स्क्रिप्ट', ''), 'हिंदी-स्क्रिप्ट');
});

test('FONT_SIZE_PT maps small, medium, and large cleanly', () => {
  assert.equal(FONT_SIZE_PT.small, 10);
  assert.equal(FONT_SIZE_PT.medium, 12);
  assert.equal(FONT_SIZE_PT.large, 15);
});

test('generateTxt and generateMarkdown include optional title and author with Unicode', () => {
  const txt = generateTxt('नमस्ते दोस्तों! 🎬', {
    ...DEFAULT_SETTINGS,
    title: 'Episode 1',
    author: 'Aarav',
  });
  assert.ok(txt.startsWith('Episode 1\nBy Aarav\n\nनमस्ते दोस्तों! 🎬'));

  const md = generateMarkdown('নমস্কার বন্ধুরা!', {
    ...DEFAULT_SETTINGS,
    title: 'Story',
    author: 'Maya',
  });
  assert.ok(md.includes('# Story'));
  assert.ok(md.includes('*By Maya*'));
  assert.ok(md.includes('নমস্কার বন্ধুরা!'));
});

test('generateStandaloneHtml safely escapes user HTML and preserves Hindi, Bengali, emojis', () => {
  const html = generateStandaloneHtml(
    '<script>alert(1)</script>\nनमस्ते বাংলা ✨',
    { ...DEFAULT_SETTINGS, title: 'Notes <1>', fontSize: 'large' }
  );
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('नमस्ते বাংলা ✨'));
  assert.ok(html.includes('font-size: 15pt;'));
});

test('generateSrt formats timestamps and splits multilingual scripts into timed cues', () => {
  assert.equal(formatSrtTimestamp(0), '00:00:00,000');
  assert.equal(formatSrtTimestamp(65432), '00:01:05,432');

  const srt = generateSrt(
    'First sentence of the video script. Second sentence follows cleanly.\nनमस्ते दोस्तों! आज हम कहानी सुनाएंगे।'
  );
  assert.ok(srt.includes('1\n00:00:00,000 --> '));
  assert.ok(srt.includes('नमस्ते दोस्तों!'));
  assert.ok(srt.includes('आज हम कहानी सुनाएंगे।'));
});

test('extractTextFromDocxXml extracts Unicode paragraphs cleanly', () => {
  const xml = `
    <w:document><w:body>
      <w:p><w:r><w:t>Scene One</w:t></w:r></w:p>
      <w:p><w:r><w:t>नमस्ते &amp; বাংলা 🎬</w:t></w:r></w:p>
    </w:body></w:document>
  `;
  assert.equal(extractTextFromDocxXml(xml), 'Scene One\nनमस्ते & বাংলা 🎬');
});

test('needsComplexShaping detects Hindi, Bengali, and emojis while keeping Latin vector-embedded', () => {
  assert.equal(needsComplexShaping('Hello world — Café naïve 100%'), false);
  assert.equal(needsComplexShaping('नमस्ते'), true);
  assert.equal(needsComplexShaping('নমস্কার'), true);
  assert.equal(needsComplexShaping('Ready to film 🎬'), true);
});
