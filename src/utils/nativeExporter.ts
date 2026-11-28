import { Capacitor } from '@capacitor/core';
import { FileSharer } from '@capgo/capacitor-file-sharer';

export interface DownloadResult {
  fileName: string;
  location: 'web' | 'downloads';
  uri?: string;
}

export interface NativeSaveOptions {
  filename: string;
  base64Data: string;
  contentType: string;
  android: {
    saveDirectory: 'downloads';
    relativePath: 'Download/ScriptShift';
  };
}

export interface NativeExportAdapter {
  isNativePlatform: () => boolean;
  saveFile: (options: NativeSaveOptions) => Promise<{ uri?: string }>;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  txt: 'text/plain',
  md: 'text/markdown',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  html: 'text/html',
  srt: 'application/x-subrip',
  zip: 'application/zip',
};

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
 * base64 string without a data-URI prefix.
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === 'function') {
    const buffer = await blob.arrayBuffer();
    return arrayBufferToBase64(buffer);
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('Could not encode file for native download.'));
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Resolves a clean MIME contentType matching the exported file extension.
 */
export function getContentTypeForFileName(
  fileName: string,
  fallbackType?: string
): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < fileName.length - 1) {
    const ext = fileName.slice(dotIdx + 1).toLowerCase();
    if (MIME_BY_EXTENSION[ext]) {
      return MIME_BY_EXTENSION[ext];
    }
  }
  const cleanFallback = fallbackType?.split(';')[0]?.trim();
  return cleanFallback || 'application/octet-stream';
}

export const capacitorExportAdapter: NativeExportAdapter = {
  isNativePlatform: () => Capacitor.isNativePlatform(),

  saveFile: async (options) => {
    return FileSharer.save(options);
  },
};

/**
 * Saves a generated Blob directly into the Android Downloads/ScriptShift folder
 * via @capgo/capacitor-file-sharer without opening the share sheet.
 */
export async function saveNativeDownload(
  blob: Blob,
  fileName: string,
  contentType?: string,
  adapter: NativeExportAdapter = capacitorExportAdapter
): Promise<DownloadResult> {
  const base64Data = await blobToBase64(blob);
  const resolvedContentType = getContentTypeForFileName(
    fileName,
    contentType ?? blob.type
  );

  try {
    const result = await adapter.saveFile({
      filename: fileName,
      contentType: resolvedContentType,
      base64Data,
      android: {
        saveDirectory: 'downloads',
        relativePath: 'Download/ScriptShift',
      },
    });

    return {
      fileName,
      location: 'downloads',
      uri: result?.uri,
    };
  } catch (err) {
    const detail =
      err instanceof Error && err.message.trim() ? err.message.trim() : '';
    throw new Error(
      detail
        ? `Could not save to Downloads: ${detail}`
        : 'Could not save file to Downloads.'
    );
  }
}

export async function exportBlobFile(
  blob: Blob,
  fileName: string,
  webSave: (blob: Blob, name: string) => void,
  contentType?: string,
  adapter: NativeExportAdapter = capacitorExportAdapter
): Promise<DownloadResult> {
  if (adapter.isNativePlatform()) {
    return saveNativeDownload(blob, fileName, contentType, adapter);
  }

  webSave(blob, fileName);
  return {
    fileName,
    location: 'web',
  };
}
