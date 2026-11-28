import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type StorageTarget = 'documents' | 'cache';

export interface DownloadResult {
  fileName: string;
  outcome: 'downloaded' | 'saved';
  location: 'web' | StorageTarget;
}

export interface NativeExportAdapter {
  isNativePlatform: () => boolean;
  fileExists: (path: string, directory: StorageTarget) => Promise<boolean>;
  writeBase64File: (
    path: string,
    base64Data: string,
    directory: StorageTarget
  ) => Promise<{ uri: string }>;
  shareFile: (options: {
    title: string;
    uri: string;
    dialogTitle: string;
  }) => Promise<void>;
}

const MAX_DUPLICATE_ATTEMPTS = 50;

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Converts any generated Blob (TXT, MD, PDF, DOCX, HTML, SRT, ZIP) into a raw
 * base64 string without a data-URI prefix so @capacitor/filesystem decodes
 * exact binary/UTF-8 bytes when writing without an encoding option.
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === 'function') {
    const buffer = await blob.arrayBuffer();
    return arrayBufferToBase64(buffer);
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('Could not encode file for native export.'));
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export function splitFileName(fileName: string): { stem: string; ext: string } {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) {
    return { stem: fileName, ext: '' };
  }
  return {
    stem: fileName.slice(0, dotIdx),
    ext: fileName.slice(dotIdx),
  };
}

/**
 * Avoids overwriting existing exports in Documents by appending a numbered
 * suffix (e.g. my-script-2.pdf) or a timestamp suffix if needed.
 */
export async function resolveUniqueFileName(
  fileName: string,
  exists: (candidate: string) => Promise<boolean>,
  now: () => number = () => Date.now()
): Promise<string> {
  if (!(await exists(fileName))) {
    return fileName;
  }

  const { stem, ext } = splitFileName(fileName);
  for (let i = 2; i <= MAX_DUPLICATE_ATTEMPTS; i++) {
    const candidate = `${stem}-${i}${ext}`;
    if (!(await exists(candidate))) {
      return candidate;
    }
  }

  return `${stem}-${now()}${ext}`;
}

export function isShareCanceledError(err: unknown): boolean {
  if (!err) return false;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : typeof (err as { message?: unknown }).message === 'string'
          ? String((err as { message?: unknown }).message)
          : '';
  return /cancel|abort|dismiss/i.test(message);
}

function mapDirectory(target: StorageTarget): Directory {
  return target === 'documents' ? Directory.Documents : Directory.Cache;
}

export const capacitorExportAdapter: NativeExportAdapter = {
  isNativePlatform: () => Capacitor.isNativePlatform(),

  fileExists: async (path, directory) => {
    try {
      await Filesystem.stat({ path, directory: mapDirectory(directory) });
      return true;
    } catch {
      return false;
    }
  },

  writeBase64File: async (path, base64Data, directory) => {
    const targetDir = mapDirectory(directory);
    const result = await Filesystem.writeFile({
      path,
      data: base64Data,
      directory: targetDir,
      recursive: true,
    });
    if (result.uri) {
      return { uri: result.uri };
    }
    const uriResult = await Filesystem.getUri({
      path,
      directory: targetDir,
    });
    return { uri: uriResult.uri };
  },

  shareFile: async ({ title, uri, dialogTitle }) => {
    await Share.share({
      title,
      files: [uri],
      dialogTitle,
    });
  },
};

/**
 * Native Capacitor Android/iOS save + share pipeline:
 * 1. Convert Blob to raw base64.
 * 2. Write to Documents (auto-renaming with a number suffix to avoid overwriting).
 * 3. Open native share sheet with the saved file URI (staging to Cache if Android's
 *    default FileProvider rejects a Documents URI).
 * 4. If writing to Documents fails, write to Cache and share from there.
 * 5. Treat user share-sheet dismissal as a clean neutral 'saved' result rather than an error.
 */
export async function saveAndShareNativeFile(
  blob: Blob,
  fileName: string,
  adapter: NativeExportAdapter = capacitorExportAdapter
): Promise<DownloadResult> {
  const base64Data = await blobToBase64(blob);
  const dialogTitle = `Save or share ${fileName}`;

  // Attempt 1: Save into Documents with a non-colliding filename
  let savedDocumentsName: string | null = null;
  let savedDocumentsUri: string | null = null;

  try {
    const uniqueName = await resolveUniqueFileName(fileName, (candidate) =>
      adapter.fileExists(candidate, 'documents')
    );
    const written = await adapter.writeBase64File(
      uniqueName,
      base64Data,
      'documents'
    );
    savedDocumentsName = uniqueName;
    savedDocumentsUri = written.uri;
  } catch {
    savedDocumentsName = null;
    savedDocumentsUri = null;
  }

  if (savedDocumentsName && savedDocumentsUri) {
    try {
      await adapter.shareFile({
        title: savedDocumentsName,
        uri: savedDocumentsUri,
        dialogTitle,
      });
      return {
        fileName: savedDocumentsName,
        outcome: 'downloaded',
        location: 'documents',
      };
    } catch (shareErr) {
      if (isShareCanceledError(shareErr)) {
        return {
          fileName: savedDocumentsName,
          outcome: 'saved',
          location: 'documents',
        };
      }

      // Some Android Capacitor setups only expose Cache in FileProvider;
      // stage a shareable copy in Cache while keeping the permanent file in Documents.
      try {
        const staged = await adapter.writeBase64File(
          savedDocumentsName,
          base64Data,
          'cache'
        );
        await adapter.shareFile({
          title: savedDocumentsName,
          uri: staged.uri,
          dialogTitle,
        });
        return {
          fileName: savedDocumentsName,
          outcome: 'downloaded',
          location: 'documents',
        };
      } catch (fallbackShareErr) {
        if (isShareCanceledError(fallbackShareErr)) {
          return {
            fileName: savedDocumentsName,
            outcome: 'saved',
            location: 'documents',
          };
        }
        throw new Error(
          'File saved to Documents, but could not open the share sheet.'
        );
      }
    }
  }

  // Attempt 2: Documents write failed — write to Cache and share from there
  let cacheUri: string;
  try {
    const cached = await adapter.writeBase64File(fileName, base64Data, 'cache');
    cacheUri = cached.uri;
  } catch {
    throw new Error('Could not save the file to your device.');
  }

  try {
    await adapter.shareFile({
      title: fileName,
      uri: cacheUri,
      dialogTitle,
    });
    return {
      fileName,
      outcome: 'downloaded',
      location: 'cache',
    };
  } catch (shareErr) {
    if (isShareCanceledError(shareErr)) {
      return {
        fileName,
        outcome: 'saved',
        location: 'cache',
      };
    }
    throw new Error('Could not open the share sheet for this file.');
  }
}

export async function exportBlobFile(
  blob: Blob,
  fileName: string,
  webSave: (blob: Blob, name: string) => void,
  adapter: NativeExportAdapter = capacitorExportAdapter
): Promise<DownloadResult> {
  if (adapter.isNativePlatform()) {
    return saveAndShareNativeFile(blob, fileName, adapter);
  }

  webSave(blob, fileName);
  return {
    fileName,
    outcome: 'downloaded',
    location: 'web',
  };
}
