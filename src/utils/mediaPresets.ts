import type { SavedMediaPreset } from '../types/layout';

export const SAVED_MEDIA_PRESETS_KEY = 'arunika_saved_media_presets_v1';
export const THEME_STORAGE_KEY = 'arunika_theme_mode_v1';

export function buildPresetShortTag(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  return cleaned.slice(0, 20) || 'Custom';
}

export function formatSavedPresetOptionLabel(preset: SavedMediaPreset): string {
  return `${preset.name} (${preset.width} × ${preset.height} cm)`;
}

export function createSavedMediaPreset(params: {
  name: string;
  width: number;
  height: number;
  margin: number;
  gap: number;
  id?: string;
  createdAt?: number;
}): SavedMediaPreset {
  const trimmedName = params.name.trim().slice(0, 40);
  if (!trimmedName) {
    throw new Error('Nama preset media tidak boleh kosong.');
  }
  if (!Number.isFinite(params.width) || params.width < 1) {
    throw new Error('Lebar media minimal 1 cm.');
  }
  if (!Number.isFinite(params.height) || params.height < 1) {
    throw new Error('Tinggi media minimal 1 cm.');
  }

  const safeMargin = Number.isFinite(params.margin) && params.margin >= 0 ? params.margin : 0;
  const safeGap = Number.isFinite(params.gap) && params.gap >= 0 ? params.gap : 0;
  const round2 = (v: number) => Math.round(v * 100) / 100;

  return {
    id: params.id || `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: trimmedName,
    width: round2(params.width),
    height: round2(params.height),
    margin: round2(safeMargin),
    gap: round2(safeGap),
    createdAt: params.createdAt ?? Date.now(),
  };
}

export function upsertSavedMediaPreset(
  presets: SavedMediaPreset[],
  next: SavedMediaPreset
): { presets: SavedMediaPreset[]; saved: SavedMediaPreset; updated: boolean } {
  const normalizedName = next.name.toLowerCase();
  const existingIdx = presets.findIndex((p) => p.name.toLowerCase() === normalizedName);

  if (existingIdx >= 0) {
    const existing = presets[existingIdx];
    const merged: SavedMediaPreset = {
      ...next,
      id: existing.id,
      createdAt: existing.createdAt,
    };
    const updatedList = [...presets];
    updatedList[existingIdx] = merged;
    return { presets: updatedList, saved: merged, updated: true };
  }

  return {
    presets: [next, ...presets],
    saved: next,
    updated: false,
  };
}

export function deleteSavedMediaPreset(
  presets: SavedMediaPreset[],
  id: string
): SavedMediaPreset[] {
  return presets.filter((p) => p.id !== id);
}

export function parseSavedMediaPresets(raw: string | null): SavedMediaPreset[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: SavedMediaPreset[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        item.name.trim().length > 0 &&
        typeof item.width === 'number' &&
        Number.isFinite(item.width) &&
        item.width >= 1 &&
        typeof item.height === 'number' &&
        Number.isFinite(item.height) &&
        item.height >= 1
      ) {
        valid.push({
          id: item.id,
          name: item.name.trim().slice(0, 40),
          width: Math.round(item.width * 100) / 100,
          height: Math.round(item.height * 100) / 100,
          margin:
            typeof item.margin === 'number' && Number.isFinite(item.margin) && item.margin >= 0
              ? Math.round(item.margin * 100) / 100
              : 0,
          gap:
            typeof item.gap === 'number' && Number.isFinite(item.gap) && item.gap >= 0
              ? Math.round(item.gap * 100) / 100
              : 0,
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function loadSavedMediaPresets(): SavedMediaPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseSavedMediaPresets(window.localStorage.getItem(SAVED_MEDIA_PRESETS_KEY));
  } catch {
    return [];
  }
}

export function persistSavedMediaPresets(presets: SavedMediaPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_MEDIA_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback to light
  }
  return 'light';
}

export function persistTheme(theme: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
