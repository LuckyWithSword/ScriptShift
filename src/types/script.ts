export type ExportFormat = 'txt' | 'pdf' | 'md' | 'docx' | 'html' | 'srt';

export type DownloadOption = ExportFormat | 'all';

export type FontSizePreset = 'small' | 'medium' | 'large';

export interface ScriptSettings {
  fileName: string;
  title: string;
  author: string;
  fontSize: FontSizePreset;
}

export const FONT_SIZE_PT: Record<FontSizePreset, number> = {
  small: 10,
  medium: 12,
  large: 15,
};

export const ALL_EXPORT_FORMATS: ExportFormat[] = [
  'txt',
  'pdf',
  'md',
  'docx',
  'html',
  'srt',
];

export const FORMAT_OPTIONS: Array<{ value: DownloadOption; label: string }> = [
  { value: 'txt', label: 'TXT' },
  { value: 'pdf', label: 'PDF' },
  { value: 'md', label: 'MD' },
  { value: 'docx', label: 'DOCX' },
  { value: 'html', label: 'HTML' },
  { value: 'srt', label: 'SRT' },
  { value: 'all', label: 'All formats (ZIP)' },
];

export const DEFAULT_SETTINGS: ScriptSettings = {
  fileName: '',
  title: '',
  author: '',
  fontSize: 'medium',
};
