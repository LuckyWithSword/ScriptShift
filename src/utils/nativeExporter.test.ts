import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blobToBase64,
  exportBlobFile,
  getContentTypeForFileName,
  type NativeExportAdapter,
  type NativeSaveOptions,
  saveNativeDownload,
} from './nativeExporter';

test('blobToBase64 encodes UTF-8 Unicode (Hindi, Bengali, emojis) without data URI prefix', async () => {
  const sample = 'नमस्ते दोस्त! ভালোবাসা ✨';
  const blob = new Blob([sample], { type: 'text/plain;charset=utf-8' });
  const base64 = await blobToBase64(blob);

  assert.equal(base64.includes('data:'), false);
  const decoded = Buffer.from(base64, 'base64').toString('utf8');
  assert.equal(decoded, sample);
});

test('getContentTypeForFileName resolves exact MIME types for all 7 export formats', () => {
  assert.equal(getContentTypeForFileName('script.txt'), 'text/plain');
  assert.equal(getContentTypeForFileName('script.md'), 'text/markdown');
  assert.equal(getContentTypeForFileName('script.pdf'), 'application/pdf');
  assert.equal(
    getContentTypeForFileName('script.docx'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  assert.equal(getContentTypeForFileName('script.html'), 'text/html');
  assert.equal(getContentTypeForFileName('script.srt'), 'application/x-subrip');
  assert.equal(getContentTypeForFileName('script.zip'), 'application/zip');
});

test('saveNativeDownload saves directly to Android Download/ScriptShift via FileSharer.save', async () => {
  let received: NativeSaveOptions | null = null;
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    saveFile: async (options) => {
      received = options;
      return { uri: 'content://media/external/downloads/42' };
    },
  };

  const blob = new Blob(['%PDF-1.4 test'], { type: 'application/pdf' });
  const result = await saveNativeDownload(
    blob,
    'my-reel.pdf',
    'application/pdf',
    adapter
  );

  assert.deepEqual(result, {
    fileName: 'my-reel.pdf',
    location: 'downloads',
    uri: 'content://media/external/downloads/42',
  });
  assert.ok(received);
  assert.equal((received as NativeSaveOptions).filename, 'my-reel.pdf');
  assert.equal((received as NativeSaveOptions).contentType, 'application/pdf');
  assert.equal(
    Buffer.from((received as NativeSaveOptions).base64Data, 'base64').toString(
      'utf8'
    ),
    '%PDF-1.4 test'
  );
  assert.deepEqual((received as NativeSaveOptions).android, {
    saveDirectory: 'downloads',
    relativePath: 'Download/ScriptShift',
  });
});

test('saveNativeDownload throws clear error when native save fails', async () => {
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    saveFile: async () => {
      throw new Error('ERR_FILE_SAVE_FAILED');
    },
  };

  await assert.rejects(
    () => saveNativeDownload(new Blob(['hello']), 'notes.txt', undefined, adapter),
    /Could not save to Downloads: ERR_FILE_SAVE_FAILED/
  );
});

test('exportBlobFile uses browser saveAs on web and FileSharer.save on native', async () => {
  let webSavedName = '';
  const webAdapter: NativeExportAdapter = {
    isNativePlatform: () => false,
    saveFile: async () => {
      throw new Error('Should not call native saveFile on web');
    },
  };

  const webResult = await exportBlobFile(
    new Blob(['web content']),
    'web-script.zip',
    (_blob, name) => {
      webSavedName = name;
    },
    'application/zip',
    webAdapter
  );

  assert.equal(webSavedName, 'web-script.zip');
  assert.deepEqual(webResult, {
    fileName: 'web-script.zip',
    location: 'web',
  });

  let nativeSavedName = '';
  const nativeAdapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    saveFile: async (opts) => {
      nativeSavedName = opts.filename;
      return { uri: 'content://downloads/1' };
    },
  };

  const nativeResult = await exportBlobFile(
    new Blob(['native content']),
    'android-script.docx',
    () => {
      throw new Error('Should not call web saveAs on native');
    },
    undefined,
    nativeAdapter
  );

  assert.equal(nativeSavedName, 'android-script.docx');
  assert.equal(nativeResult.location, 'downloads');
});
