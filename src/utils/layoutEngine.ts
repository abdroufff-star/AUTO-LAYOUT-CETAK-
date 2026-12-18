import type { EffectiveDpiStatus, FileType, LayoutItem, LayoutMode } from '../types/layout';

const EPS = 1e-6;

export function fitCount(space: number, size: number, gap: number): number {
  if (size <= 0 || space + EPS < size) return 0;
  return Math.floor((space + gap + EPS) / (size + gap));
}

export function generateGrid(
  cols: number,
  rows: number,
  w: number,
  h: number,
  gap: number,
  rotated: boolean,
  startX = 0,
  startY = 0
): LayoutItem[] {
  const items: LayoutItem[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      items.push({
        x: startX + c * (w + gap),
        y: startY + r * (h + gap),
        w,
        h,
        rotated,
      });
    }
  }
  return items;
}

export interface CalculateLayoutParams {
  mediaW: number;
  mediaH: number;
  margin: number;
  gap: number;
  itemW: number;
  itemH: number;
  mode: LayoutMode;
  autoCenter: boolean;
}

export function calculateLayout(params: CalculateLayoutParams): LayoutItem[] {
  const { mediaW, mediaH, margin, gap, itemW: w, itemH: h, mode, autoCenter } = params;
  if (w <= 0 || h <= 0) return [];

  const W = Math.max(0, mediaW - 2 * margin);
  const H = Math.max(0, mediaH - 2 * margin);
  const g = Math.max(0, gap);

  if (W <= 0 || H <= 0) return [];

  const cols0 = fitCount(W, w, g);
  const rows0 = fitCount(H, h, g);
  const pureNormal = generateGrid(cols0, rows0, w, h, g, false);

  const cols90 = fitCount(W, h, g);
  const rows90 = fitCount(H, w, g);
  const pureRotated = generateGrid(cols90, rows90, h, w, g, true);

  let best: LayoutItem[] = [];

  if (mode === 'normal') {
    best = pureNormal;
  } else if (mode === 'rotated') {
    best = pureRotated;
  } else {
    const candidates: LayoutItem[][] = [pureNormal, pureRotated];

    // Horizontal split: Normal top + Rotated bottom
    for (let r1 = 1; r1 <= rows0; r1++) {
      const usedH = r1 * h + (r1 - 1) * g;
      const r2 = fitCount(H - usedH - g, w, g);
      if (r2 > 0 && cols90 > 0) {
        candidates.push([
          ...generateGrid(cols0, r1, w, h, g, false, 0, 0),
          ...generateGrid(cols90, r2, h, w, g, true, 0, usedH + g),
        ]);
      }
    }

    // Horizontal split: Rotated top + Normal bottom
    for (let r1 = 1; r1 <= rows90; r1++) {
      const usedH = r1 * w + (r1 - 1) * g;
      const r2 = fitCount(H - usedH - g, h, g);
      if (r2 > 0 && cols0 > 0) {
        candidates.push([
          ...generateGrid(cols90, r1, h, w, g, true, 0, 0),
          ...generateGrid(cols0, r2, w, h, g, false, 0, usedH + g),
        ]);
      }
    }

    // Vertical split: Normal left + Rotated right
    for (let c1 = 1; c1 <= cols0; c1++) {
      const usedW = c1 * w + (c1 - 1) * g;
      const c2 = fitCount(W - usedW - g, h, g);
      if (c2 > 0 && rows90 > 0) {
        candidates.push([
          ...generateGrid(c1, rows0, w, h, g, false, 0, 0),
          ...generateGrid(c2, rows90, h, w, g, true, usedW + g, 0),
        ]);
      }
    }

    // Vertical split: Rotated left + Normal right
    for (let c1 = 1; c1 <= cols90; c1++) {
      const usedW = c1 * h + (c1 - 1) * g;
      const c2 = fitCount(W - usedW - g, w, g);
      if (c2 > 0 && rows0 > 0) {
        candidates.push([
          ...generateGrid(c1, rows90, h, w, g, true, 0, 0),
          ...generateGrid(c2, rows0, w, h, g, false, usedW + g, 0),
        ]);
      }
    }

    best = candidates.reduce((a, b) => (b.length > a.length ? b : a), []);
  }

  if (best.length === 0) return [];

  let maxX = 0;
  let maxY = 0;
  for (const it of best) {
    maxX = Math.max(maxX, it.x + it.w);
    maxY = Math.max(maxY, it.y + it.h);
  }

  const offX = autoCenter ? margin + (W - maxX) / 2 : margin;
  const offY = autoCenter ? margin + (H - maxY) / 2 : margin;

  return best.map((it) => ({
    ...it,
    x: it.x + offX,
    y: it.y + offY,
  }));
}

export function cmToPt(cm: number): number {
  return (cm * 72) / 2.54;
}

export function sanitizeFilename(name: string): string {
  const cleaned = (name || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\.(pdf|png|jpg|jpeg)$/i, '')
    .trim();
  return cleaned || 'ARUNIKA_layout_cetak';
}

export function generateSmartFilename(params: {
  baseName: string;
  mediaPresetLabel: string;
  mediaW: number;
  mediaH: number;
  pcs: number;
}): string {
  const { baseName, mediaPresetLabel, mediaW, mediaH, pcs } = params;
  const mediaTag = mediaPresetLabel || `${mediaW}x${mediaH}cm`;
  if (!baseName) {
    return `ARUNIKA_${mediaTag}_${pcs}pcs`;
  }
  const cleanBase = sanitizeFilename(baseName).slice(0, 26);
  return `${cleanBase}_${mediaTag}_${pcs}pcs`;
}

export function calculateEffectiveDpi(params: {
  fileType: FileType;
  pixelW: number;
  pixelH: number;
  activeW: number;
  activeH: number;
}): EffectiveDpiStatus {
  const { fileType, pixelW, pixelH, activeW, activeH } = params;
  if (fileType === 'pdf') {
    return { label: 'Vektor PDF (Tajam)', tone: 'emerald', dpi: null };
  }
  if (activeW <= 0 || activeH <= 0) {
    return { label: '0 DPI', tone: 'rose', dpi: 0 };
  }
  const effDpi = Math.round(Math.min(pixelW / (activeW / 2.54), pixelH / (activeH / 2.54)));
  if (effDpi >= 300) {
    return { label: `Tajam · ${effDpi} DPI`, tone: 'emerald', dpi: effDpi };
  }
  if (effDpi >= 150) {
    return { label: `Cukup · ${effDpi} DPI`, tone: 'amber', dpi: effDpi };
  }
  return { label: `Rendah · ${effDpi} DPI`, tone: 'rose', dpi: effDpi };
}

export function computeLayoutStats(params: {
  items: LayoutItem[];
  hasFile: boolean;
  mediaW: number;
  mediaH: number;
  activeW: number;
  activeH: number;
}) {
  const { items, hasFile, mediaW, mediaH, activeW, activeH } = params;
  const count = items.length;
  const count0 = items.filter((i) => !i.rotated).length;
  const count90 = items.filter((i) => i.rotated).length;

  let breakdown = 'Unggah file untuk mulai';
  if (hasFile) {
    if (count === 0) {
      breakdown = 'File melebihi media';
    } else if (count0 > 0 && count90 > 0) {
      breakdown = `${count0} pcs 0° + ${count90} pcs 90°`;
    } else if (count90 > 0) {
      breakdown = `${count90} pcs Putar (90°)`;
    } else {
      breakdown = `${count0} pcs Normal (0°)`;
    }
  }

  const mediaArea = mediaW * mediaH;
  const usedArea = count * activeW * activeH;
  const efficiency = mediaArea > 0 ? (usedArea / mediaArea) * 100 : 0;

  const outPxW = Math.round((mediaW / 2.54) * 300);
  const outPxH = Math.round((mediaH / 2.54) * 300);

  return {
    count,
    count0,
    count90,
    breakdown,
    efficiency,
    outPxW,
    outPxH,
  };
}

export interface PrintCostEstimate {
  sheets: number;
  pricePerSheet: number;
  totalCost: number;
  totalPcs: number;
  costPerPcs: number | null;
}

export function calculatePrintCost(params: {
  sheetCount: number;
  pricePerSheet: number;
  itemsPerSheet: number;
}): PrintCostEstimate {
  const sheets = Number.isFinite(params.sheetCount)
    ? Math.max(0, Math.floor(params.sheetCount))
    : 0;
  const pricePerSheet = Number.isFinite(params.pricePerSheet)
    ? Math.max(0, params.pricePerSheet)
    : 0;
  const perSheet = Number.isFinite(params.itemsPerSheet)
    ? Math.max(0, Math.floor(params.itemsPerSheet))
    : 0;

  const totalCost = sheets * pricePerSheet;
  const totalPcs = sheets * perSheet;
  const costPerPcs = totalPcs > 0 ? totalCost / totalPcs : null;

  return {
    sheets,
    pricePerSheet,
    totalCost,
    totalPcs,
    costPerPcs,
  };
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${digits}`;
}

