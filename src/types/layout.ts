export type FileType = 'pdf' | 'png' | 'jpeg';
export type SizeMode = 'original' | 'custom';
export type LayoutMode = 'auto' | 'normal' | 'rotated';
export type MobileTab = 'settings' | 'preview' | 'export';

export interface MediaPresetOption {
  value: string;
  label: string;
  shortTag: string;
  width?: number;
  height?: number;
}

export interface SavedMediaPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  margin: number;
  gap: number;
  createdAt: number;
}

export const MEDIA_PRESETS: MediaPresetOption[] = [
  { value: '31x47', label: 'A3+ (31 × 47 cm)', shortTag: 'A3Plus', width: 31, height: 47 },
  { value: '29.7x42', label: 'A3 (29.7 × 42 cm)', shortTag: 'A3', width: 29.7, height: 42 },
  { value: '21x29.7', label: 'A4 (21 × 29.7 cm)', shortTag: 'A4', width: 21, height: 29.7 },
  { value: '21.5x33', label: 'F4 / Folio (21.5 × 33 cm)', shortTag: 'F4', width: 21.5, height: 33 },
  { value: '60x100', label: 'Stiker Roll (60 × 100 cm)', shortTag: 'Roll60x100', width: 60, height: 100 },
  { value: 'custom', label: 'Custom Media (cm)', shortTag: '' },
];

export interface LayoutItem {
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export interface LoadedDesignFile {
  fileType: FileType;
  fileName: string;
  baseName: string;
  originalBytes: Uint8Array;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pdfDocProxy: any | null;
  previewCanvasSrc: HTMLCanvasElement;
  thumbUrl: string;
  pixelW: number;
  pixelH: number;
  origW: number;
  origH: number;
  metaSource: string;
  missingDpi: boolean;
}

export interface EffectiveDpiStatus {
  label: string;
  tone: 'emerald' | 'amber' | 'rose';
  dpi: number | null;
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error';
}

