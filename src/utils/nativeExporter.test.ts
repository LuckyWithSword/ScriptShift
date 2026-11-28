import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blobToBase64,
  exportBlobFile,
  isShareCanceledError,
  type NativeExportAdapter,
  resolveUniqueFileName,
  saveAndShareNativeFile,
  splitFileName,
} from './nativeExporter';

test('blobToBase64 encodes UTF-8 Unicode (Hindi, Bengali, emojis) without data URI prefix', async () => {
  const sample = 'नमस्ते दोस्त! ভালোবাসা ✨';
  const blob = new Blob([sample], { type: 'text/plain;charset=utf-8' });
  const base64 = await blobToBase64(blob);

  assert.equal(base64.includes('data:'), false);
  const decoded = Buffer.from(base64, 'base64').toString('utf8');
  assert.equal(decoded, sample);
});

test('splitFileName and resolveUniqueFileName append numbered or timestamp suffix without overwriting', async () => {
  assert.deepEqual(splitFileName('my-script.pdf'), {
    stem: 'my-script',
    ext: '.pdf',
  });
  assert.deepEqual(splitFileName('archive.v1.zip'), {
    stem: 'archive.v1',
    ext: '.zip',
  });

  const existing = new Set(['my-script.pdf', 'my-script-2.pdf']);
  const unique = await resolveUniqueFileName('my-script.pdf', async (name) =>
    existing.has(name)
  );
  assert.equal(unique, 'my-script-3.pdf');

  // Overflow cap falls back to timestamp suffix
  const timestamped = await resolveUniqueFileName(
    'script.txt',
    async () => true,
    () => 1730000000000
  );
  assert.equal(timestamped, 'script-1730000000000.txt');
});

test('isShareCanceledError detects cancellation messages cleanly', () => {
  assert.equal(isShareCanceledError(new Error('Share canceled')), true);
  assert.equal(isShareCanceledError(new Error('User dismissed share sheet')), true);
  assert.equal(isShareCanceledError(new Error('Permission denied')), false);
});

test('saveAndShareNativeFile writes unique filename to Documents and opens share sheet', async () => {
  const calls: string[] = [];
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    fileExists: async (path) => path === 'reel.pdf',
    writeBase64File: async (path, data, dir) => {
      calls.push(`write:${dir}:${path}:${data.length > 0}`);
      return { uri: `file:///storage/Documents/${path}` };
    },
    shareFile: async ({ title, uri }) => {
      calls.push(`share:${title}:${uri}`);
    },
  };

  const blob = new Blob(['PDF-BYTES'], { type: 'application/pdf' });
  const result = await saveAndShareNativeFile(blob, 'reel.pdf', adapter);

  assert.deepEqual(result, {
    fileName: 'reel-2.pdf',
    outcome: 'downloaded',
    location: 'documents',
  });
  assert.deepEqual(calls, [
    'write:documents:reel-2.pdf:true',
    'share:reel-2.pdf:file:///storage/Documents/reel-2.pdf',
  ]);
});

test('saveAndShareNativeFile returns neutral saved outcome when share sheet is closed', async () => {
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    fileExists: async () => false,
    writeBase64File: async (path) => ({ uri: `file:///docs/${path}` }),
    shareFile: async () => {
      throw new Error('Share canceled');
    },
  };

  const result = await saveAndShareNativeFile(
    new Blob(['hello']),
    'notes.txt',
    adapter
  );
  assert.deepEqual(result, {
    fileName: 'notes.txt',
    outcome: 'saved',
    location: 'documents',
  });
});

test('saveAndShareNativeFile falls back to Cache when Documents write fails', async () => {
  const calls: string[] = [];
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    fileExists: async () => false,
    writeBase64File: async (path, _data, dir) => {
      calls.push(`write:${dir}:${path}`);
      if (dir === 'documents') {
        throw new Error('EACCES permission denied');
      }
      return { uri: `file:///cache/${path}` };
    },
    shareFile: async ({ uri }) => {
      calls.push(`share:${uri}`);
    },
  };

  const result = await saveAndShareNativeFile(
    new Blob(['zipdata']),
    'all.zip',
    adapter
  );
  assert.deepEqual(result, {
    fileName: 'all.zip',
    outcome: 'downloaded',
    location: 'cache',
  });
  assert.deepEqual(calls, [
    'write:documents:all.zip',
    'write:cache:all.zip',
    'share:file:///cache/all.zip',
  ]);
});

test('saveAndShareNativeFile stages Cache copy if Android FileProvider rejects Documents URI', async () => {
  const calls: string[] = [];
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    fileExists: async () => false,
    writeBase64File: async (path, _data, dir) => {
      calls.push(`write:${dir}:${path}`);
      return { uri: `file:///${dir}/${path}` };
    },
    shareFile: async ({ uri }) => {
      calls.push(`share:${uri}`);
      if (uri.includes('/documents/')) {
        throw new Error('Failed to find configured root that contains /documents');
      }
    },
  };

  const result = await saveAndShareNativeFile(
    new Blob(['docxdata']),
    'story.docx',
    adapter
  );
  assert.deepEqual(result, {
    fileName: 'story.docx',
    outcome: 'downloaded',
    location: 'documents',
  });
  assert.deepEqual(calls, [
    'write:documents:story.docx',
    'share:file:///documents/story.docx',
    'write:cache:story.docx',
    'share:file:///cache/story.docx',
  ]);
});

test('saveAndShareNativeFile throws clear error when both Documents and Cache writes fail', async () => {
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => true,
    fileExists: async () => false,
    writeBase64File: async () => {
      throw new Error('Disk full');
    },
    shareFile: async () => {},
  };

  await assert.rejects(
    () => saveAndShareNativeFile(new Blob(['hi']), 'fail.md', adapter),
    /Could not save the file/
  );
});

test('exportBlobFile uses browser saveAs when not running on a native platform', async () => {
  let savedName = '';
  const adapter: NativeExportAdapter = {
    isNativePlatform: () => false,
    fileExists: async () => false,
    writeBase64File: async () => {
      throw new Error('Should not call native write on web');
    },
    shareFile: async () => {
      throw new Error('Should not call native share on web');
    },
  };

  const result = await exportBlobFile(
    new Blob(['web content']),
    'web-script.srt',
    (_blob, name) => {
      savedName = name;
    },
    adapter
  );

  assert.equal(savedName, 'web-script.srt');
  assert.deepEqual(result, {
    fileName: 'web-script.srt',
    outcome: 'downloaded',
    location: 'web',
  });
});
