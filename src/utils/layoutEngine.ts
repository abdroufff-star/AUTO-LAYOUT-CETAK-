import type {
  EffectiveDpiStatus,
  FileType,
  LayoutItem,
  LayoutMode,
  MultiFilePackSpec,
  MultiLayoutResult,
  MultiSheetLayoutResult,
  PlacedLayoutItem,
  SheetLayout,
} from '../types/layout';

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
  fileCount?: number;
  totalSheets?: number;
  mediaPresetLabel: string;
  mediaW: number;
  mediaH: number;
  pcs: number;
}): string {
  const {
    baseName,
    fileCount = 1,
    totalSheets = 1,
    mediaPresetLabel,
    mediaW,
    mediaH,
    pcs,
  } = params;
  const mediaTag = mediaPresetLabel || `${mediaW}x${mediaH}cm`;
  const sheetTag = totalSheets > 1 ? `_${totalSheets}Lembar` : '';
  if (fileCount > 1) {
    return `ARUNIKA_Campur${fileCount}File_${mediaTag}${sheetTag}_${pcs}pcs`;
  }
  if (!baseName) {
    return `ARUNIKA_${mediaTag}${sheetTag}_${pcs}pcs`;
  }
  const cleanBase = sanitizeFilename(baseName).slice(0, 26);
  return `${cleanBase}_${mediaTag}${sheetTag}_${pcs}pcs`;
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
  multiSheetSetSheets?: number;
  multiSheetSetPcs?: number;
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

  let totalPcs = sheets * perSheet;
  if (
    params.multiSheetSetSheets &&
    params.multiSheetSetSheets > 1 &&
    params.multiSheetSetPcs &&
    params.multiSheetSetPcs > 0
  ) {
    if (sheets === params.multiSheetSetSheets) {
      totalPcs = params.multiSheetSetPcs;
    } else if (sheets % params.multiSheetSetSheets === 0) {
      totalPcs = (sheets / params.multiSheetSetSheets) * params.multiSheetSetPcs;
    } else {
      totalPcs = Math.round((sheets / params.multiSheetSetSheets) * params.multiSheetSetPcs);
    }
  }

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

export const FILE_BADGE_COLORS = [
  '#1d4ed8', // blue
  '#0f766e', // teal
  '#7c3aed', // violet
  '#b45309', // amber
  '#be123c', // rose
  '#0369a1', // sky
  '#15803d', // green
  '#4338ca', // indigo
];

export function getFileBadgeLetter(index: number): string {
  let n = index;
  let label = '';
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

export function getFileAccentColor(index: number): string {
  return FILE_BADGE_COLORS[index % FILE_BADGE_COLORS.length];
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PackUnit {
  fileId: string;
  fileIndex: number;
  w: number;
  h: number;
}

type PlacementRule = 'bssf' | 'bl';

function findBestPlacement(
  freeRects: FreeRect[],
  unit: PackUnit,
  gap: number,
  mode: LayoutMode,
  rule: PlacementRule
): { x: number; y: number; w: number; h: number; pw: number; ph: number; rotated: boolean } | null {
  const orientations: Array<{ w: number; h: number; rotated: boolean }> = [];
  if (mode === 'auto' || mode === 'normal') {
    orientations.push({ w: unit.w, h: unit.h, rotated: false });
  }
  if ((mode === 'auto' && Math.abs(unit.w - unit.h) > EPS) || mode === 'rotated') {
    orientations.push({ w: unit.h, h: unit.w, rotated: true });
  }

  let bestScore1 = Number.POSITIVE_INFINITY;
  let bestScore2 = Number.POSITIVE_INFINITY;
  let bestChoice: {
    x: number;
    y: number;
    w: number;
    h: number;
    pw: number;
    ph: number;
    rotated: boolean;
  } | null = null;

  for (const fr of freeRects) {
    for (const ori of orientations) {
      const pw = ori.w + gap;
      const ph = ori.h + gap;
      if (pw <= fr.w + EPS && ph <= fr.h + EPS) {
        let s1: number;
        let s2: number;
        if (rule === 'bssf') {
          const leftoverH = Math.abs(fr.w - pw);
          const leftoverV = Math.abs(fr.h - ph);
          s1 = Math.min(leftoverH, leftoverV);
          s2 = Math.max(leftoverH, leftoverV);
        } else {
          s1 = fr.y + ph;
          s2 = fr.x;
        }

        if (
          s1 < bestScore1 - EPS ||
          (Math.abs(s1 - bestScore1) <= EPS && s2 < bestScore2 - EPS)
        ) {
          bestScore1 = s1;
          bestScore2 = s2;
          bestChoice = {
            x: fr.x,
            y: fr.y,
            w: ori.w,
            h: ori.h,
            pw,
            ph,
            rotated: ori.rotated,
          };
        }
      }
    }
  }

  return bestChoice;
}

function splitAndPruneFreeRects(
  freeRects: FreeRect[],
  placed: { x: number; y: number; w: number; h: number }
): FreeRect[] {
  const next: FreeRect[] = [];

  for (const fr of freeRects) {
    const intersects =
      placed.x < fr.x + fr.w - EPS &&
      placed.x + placed.w > fr.x + EPS &&
      placed.y < fr.y + fr.h - EPS &&
      placed.y + placed.h > fr.y + EPS;

    if (!intersects) {
      next.push(fr);
      continue;
    }

    // Top strip
    if (placed.y > fr.y + EPS) {
      next.push({ x: fr.x, y: fr.y, w: fr.w, h: placed.y - fr.y });
    }
    // Bottom strip
    if (placed.y + placed.h < fr.y + fr.h - EPS) {
      next.push({
        x: fr.x,
        y: placed.y + placed.h,
        w: fr.w,
        h: fr.y + fr.h - (placed.y + placed.h),
      });
    }
    // Left strip
    if (placed.x > fr.x + EPS) {
      next.push({ x: fr.x, y: fr.y, w: placed.x - fr.x, h: fr.h });
    }
    // Right strip
    if (placed.x + placed.w < fr.x + fr.w - EPS) {
      next.push({
        x: placed.x + placed.w,
        y: fr.y,
        w: fr.x + fr.w - (placed.x + placed.w),
        h: fr.h,
      });
    }
  }

  // Prune any free rect completely contained in another
  const pruned: FreeRect[] = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    let contained = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const b = next[j];
      if (
        a.x >= b.x - EPS &&
        a.y >= b.y - EPS &&
        a.x + a.w <= b.x + b.w + EPS &&
        a.y + a.h <= b.y + b.h + EPS
      ) {
        // If identical, keep the one with smaller index
        const same =
          Math.abs(a.x - b.x) <= EPS &&
          Math.abs(a.y - b.y) <= EPS &&
          Math.abs(a.w - b.w) <= EPS &&
          Math.abs(a.h - b.h) <= EPS;
        if (!same || j < i) {
          contained = true;
          break;
        }
      }
    }
    if (!contained) {
      pruned.push(a);
    }
  }

  return pruned;
}

function runMaxRectsAttempt(params: {
  W: number;
  H: number;
  gap: number;
  mode: LayoutMode;
  exactUnits: PackUnit[];
  fillUnits: PackUnit[];
  rule: PlacementRule;
}): { placed: PlacedLayoutItem[]; exactPlaced: number; bboxArea: number } {
  const { W, H, gap, mode, exactUnits, fillUnits, rule } = params;
  let freeRects: FreeRect[] = [{ x: 0, y: 0, w: W + gap, h: H + gap }];
  const placed: PlacedLayoutItem[] = [];
  let exactPlaced = 0;

  for (const unit of exactUnits) {
    const choice = findBestPlacement(freeRects, unit, gap, mode, rule);
    if (!choice) continue;
    placed.push({
      fileId: unit.fileId,
      fileIndex: unit.fileIndex,
      activeW: unit.w,
      activeH: unit.h,
      x: choice.x,
      y: choice.y,
      w: choice.w,
      h: choice.h,
      rotated: choice.rotated,
    });
    exactPlaced++;
    freeRects = splitAndPruneFreeRects(freeRects, {
      x: choice.x,
      y: choice.y,
      w: choice.pw,
      h: choice.ph,
    });
  }

  // Greedily pack any "fill remaining space" files
  if (fillUnits.length > 0) {
    const maxFillExtra = 400;
    let added = 0;
    let madeProgress = true;
    while (madeProgress && added < maxFillExtra) {
      madeProgress = false;
      for (const unit of fillUnits) {
        if (added >= maxFillExtra) break;
        const choice = findBestPlacement(freeRects, unit, gap, mode, rule);
        if (!choice) continue;
        placed.push({
          fileId: unit.fileId,
          fileIndex: unit.fileIndex,
          activeW: unit.w,
          activeH: unit.h,
          x: choice.x,
          y: choice.y,
          w: choice.w,
          h: choice.h,
          rotated: choice.rotated,
        });
        added++;
        madeProgress = true;
        freeRects = splitAndPruneFreeRects(freeRects, {
          x: choice.x,
          y: choice.y,
          w: choice.pw,
          h: choice.ph,
        });
      }
    }
  }

  let maxX = 0;
  let maxY = 0;
  for (const it of placed) {
    maxX = Math.max(maxX, it.x + it.w);
    maxY = Math.max(maxY, it.y + it.h);
  }

  return { placed, exactPlaced, bboxArea: maxX * maxY };
}

export interface CalculateMultiLayoutParams {
  mediaW: number;
  mediaH: number;
  margin: number;
  gap: number;
  files: MultiFilePackSpec[];
  mode: LayoutMode;
  autoCenter: boolean;
}

export function calculateMultiFileLayout(params: CalculateMultiLayoutParams): MultiLayoutResult {
  const { mediaW, mediaH, margin, gap, files, mode, autoCenter } = params;
  const placedByFile: Record<string, number> = {};
  const requestedByFile: Record<string, number> = {};
  for (const f of files) {
    placedByFile[f.id] = 0;
    requestedByFile[f.id] = f.qtyMode === 'exact' ? Math.max(0, Math.floor(f.qty)) : 0;
  }

  const W = Math.max(0, mediaW - 2 * margin);
  const H = Math.max(0, mediaH - 2 * margin);
  const g = Math.max(0, gap);

  if (files.length === 0 || W <= 0 || H <= 0) {
    const totalRequested = Object.values(requestedByFile).reduce((a, b) => a + b, 0);
    return {
      items: [],
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
    };
  }

  // Optimal single-file full-sheet fast path
  if (files.length === 1 && files[0].qtyMode === 'fill') {
    const f = files[0];
    const singleItems = calculateLayout({
      mediaW,
      mediaH,
      margin,
      gap: g,
      itemW: f.w,
      itemH: f.h,
      mode,
      autoCenter,
    });
    const items: PlacedLayoutItem[] = singleItems.map((it) => ({
      ...it,
      fileId: f.id,
      fileIndex: 0,
      activeW: f.w,
      activeH: f.h,
    }));
    placedByFile[f.id] = items.length;
    return {
      items,
      totalRequested: items.length,
      totalPlaced: items.length,
      unplacedCount: 0,
      placedByFile,
      requestedByFile,
    };
  }

  const exactUnits: PackUnit[] = [];
  const fillUnits: PackUnit[] = [];

  files.forEach((f, idx) => {
    if (f.w <= 0 || f.h <= 0) return;
    if (f.qtyMode === 'fill') {
      fillUnits.push({ fileId: f.id, fileIndex: idx, w: f.w, h: f.h });
    } else {
      const count = Math.max(0, Math.min(400, Math.floor(f.qty)));
      requestedByFile[f.id] = count;
      for (let k = 0; k < count; k++) {
        exactUnits.push({ fileId: f.id, fileIndex: idx, w: f.w, h: f.h });
      }
    }
  });

  const totalRequested = exactUnits.length;

  const sortStrategies: Array<((a: PackUnit, b: PackUnit) => number) | null> = [
    null, // Preserve sequential file order when capacity ties (e.g. File 1 & 2 on Sheet 1)
    (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
    (a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h),
    (a, b) => b.h - a.h || b.w - a.w,
  ];
  const rules: PlacementRule[] = ['bssf', 'bl'];

  let bestAttempt: { placed: PlacedLayoutItem[]; exactPlaced: number; bboxArea: number } | null =
    null;

  for (const sorter of sortStrategies) {
    const sortedExact = sorter ? [...exactUnits].sort(sorter) : exactUnits;
    const sortedFill = sorter ? [...fillUnits].sort(sorter) : fillUnits;
    for (const rule of rules) {
      const attempt = runMaxRectsAttempt({
        W,
        H,
        gap: g,
        mode,
        exactUnits: sortedExact,
        fillUnits: sortedFill,
        rule,
      });

      if (
        !bestAttempt ||
        attempt.exactPlaced > bestAttempt.exactPlaced ||
        (attempt.exactPlaced === bestAttempt.exactPlaced &&
          attempt.placed.length > bestAttempt.placed.length) ||
        (attempt.exactPlaced === bestAttempt.exactPlaced &&
          attempt.placed.length === bestAttempt.placed.length &&
          attempt.bboxArea < bestAttempt.bboxArea - EPS)
      ) {
        bestAttempt = attempt;
      }
    }
  }

  const rawPlaced = bestAttempt?.placed ?? [];
  if (rawPlaced.length === 0) {
    return {
      items: [],
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
    };
  }

  let maxX = 0;
  let maxY = 0;
  for (const it of rawPlaced) {
    maxX = Math.max(maxX, it.x + it.w);
    maxY = Math.max(maxY, it.y + it.h);
  }

  const offX = autoCenter ? margin + (W - maxX) / 2 : margin;
  const offY = autoCenter ? margin + (H - maxY) / 2 : margin;

  const finalItems: PlacedLayoutItem[] = rawPlaced.map((it) => ({
    ...it,
    x: it.x + offX,
    y: it.y + offY,
  }));

  for (const it of finalItems) {
    placedByFile[it.fileId] = (placedByFile[it.fileId] ?? 0) + 1;
  }

  const exactPlaced = bestAttempt?.exactPlaced ?? 0;

  return {
    items: finalItems,
    totalRequested,
    totalPlaced: finalItems.length,
    unplacedCount: Math.max(0, totalRequested - exactPlaced),
    placedByFile,
    requestedByFile,
  };
}

export function findFitToOneSheetScale(params: {
  mediaW: number;
  mediaH: number;
  margin: number;
  gap: number;
  files: MultiFilePackSpec[];
  mode: LayoutMode;
}): number | null {
  const { mediaW, mediaH, margin, gap, files, mode } = params;
  const exactOnly = files.filter((f) => f.qtyMode === 'exact' && f.qty > 0 && f.w > 0 && f.h > 0);
  if (exactOnly.length === 0) return 1;

  const fitsAt = (scale: number) => {
    const scaled = exactOnly.map((f) => ({
      ...f,
      w: Math.max(0.5, f.w * scale),
      h: Math.max(0.5, f.h * scale),
    }));
    const res = calculateMultiFileLayout({
      mediaW,
      mediaH,
      margin,
      gap,
      files: scaled,
      mode,
      autoCenter: false,
    });
    return res.unplacedCount === 0;
  };

  if (fitsAt(1)) return 1;

  let lo = 0.05;
  let hi = 1.0;
  let best: number | null = null;

  for (let iter = 0; iter < 14; iter++) {
    const mid = (lo + hi) / 2;
    if (fitsAt(mid)) {
      best = mid;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  if (best === null) return null;
  // Slightly conservative floor to 3 decimals so 2-decimal cm rounding still fits cleanly
  return Math.max(0.05, Math.floor(best * 1000) / 1000);
}

export function computeMultiLayoutStats(params: {
  items: PlacedLayoutItem[];
  fileCount: number;
  mediaW: number;
  mediaH: number;
}) {
  const { items, fileCount, mediaW, mediaH } = params;
  const count = items.length;
  const count0 = items.filter((i) => !i.rotated).length;
  const count90 = items.filter((i) => i.rotated).length;

  let breakdown = 'Unggah file untuk mulai';
  if (fileCount > 0) {
    if (count === 0) {
      breakdown = 'File melebihi media';
    } else if (fileCount > 1) {
      const uniqueFilesPlaced = new Set(items.map((i) => i.fileId)).size;
      breakdown = `${uniqueFilesPlaced} file · ${count0} pcs 0° + ${count90} pcs 90°`;
      if (count90 === 0) breakdown = `${uniqueFilesPlaced} file · ${count0} pcs Normal (0°)`;
      else if (count0 === 0) breakdown = `${uniqueFilesPlaced} file · ${count90} pcs Putar (90°)`;
    } else if (count0 > 0 && count90 > 0) {
      breakdown = `${count0} pcs 0° + ${count90} pcs 90°`;
    } else if (count90 > 0) {
      breakdown = `${count90} pcs Putar (90°)`;
    } else {
      breakdown = `${count0} pcs Normal (0°)`;
    }
  }

  const mediaArea = mediaW * mediaH;
  const usedArea = items.reduce((acc, it) => acc + it.w * it.h, 0);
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

export function computeDuplicateQty(params: {
  qtyMode: 'exact' | 'fill';
  currentQty: number;
  placedCount: number;
  maxQty?: number;
}): number {
  const maxQty = params.maxQty ?? 400;
  const base =
    params.qtyMode === 'fill' && params.placedCount > 0
      ? Math.floor(params.placedCount)
      : Math.max(1, Math.floor(params.currentQty));
  return Math.min(maxQty, Math.max(2, base * 2));
}

export function shouldAutoDisableCropMarks(
  fileTypes: Array<'pdf' | 'png' | 'jpeg'>
): boolean {
  return fileTypes.length > 0 && fileTypes.every((t) => t === 'png');
}

export function shouldDrawCropMarksForItem(params: {
  cropMarks: boolean;
  fileType?: 'pdf' | 'png' | 'jpeg';
  allowCropMarksOnPng: boolean;
}): boolean {
  if (!params.cropMarks) return false;
  if (params.fileType === 'png' && !params.allowCropMarksOnPng) return false;
  return true;
}

export function computeDefaultBatchQty(params: {
  newFiles: Array<{ w: number; h: number }>;
  mediaW: number;
  mediaH: number;
  margin: number;
  existingCount: number;
}): number {
  const { newFiles, mediaW, mediaH, margin, existingCount } = params;
  const totalFiles = existingCount + newFiles.length;
  if (totalFiles > 3) return 1;

  const usableW = Math.max(0, mediaW - 2 * margin);
  const usableH = Math.max(0, mediaH - 2 * margin);
  const usableArea = usableW * usableH;
  if (usableArea <= 0) return 1;

  const areaAt10 = newFiles.reduce((sum, f) => sum + Math.max(0, f.w) * Math.max(0, f.h) * 10, 0);
  return areaAt10 <= usableArea * 0.95 ? 10 : 1;
}

function fitUnitInCell(params: {
  w: number;
  h: number;
  cellW: number;
  cellH: number;
  mode: LayoutMode;
}): { w: number; h: number; activeW: number; activeH: number; rotated: boolean; area: number } | null {
  const { w, h, cellW, cellH, mode } = params;
  if (w <= 0 || h <= 0 || cellW <= EPS || cellH <= EPS) return null;

  const scale0 = Math.min(cellW / w, cellH / h);
  const cand0 = {
    w: w * scale0,
    h: h * scale0,
    activeW: w * scale0,
    activeH: h * scale0,
    rotated: false,
    area: w * scale0 * (h * scale0),
  };

  const scale90 = Math.min(cellW / h, cellH / w);
  const cand90 = {
    w: h * scale90,
    h: w * scale90,
    activeW: w * scale90,
    activeH: h * scale90,
    rotated: true,
    area: h * scale90 * (w * scale90),
  };

  if (mode === 'normal') return cand0;
  if (mode === 'rotated') return cand90;
  return cand90.area > cand0.area + EPS ? cand90 : cand0;
}

export function findOptimalNUpGrid(params: {
  usableW: number;
  usableH: number;
  gap: number;
  targetPerSheet: number;
  sampleDims: Array<{ w: number; h: number }>;
  mode: LayoutMode;
}): { cols: number; rows: number; cellW: number; cellH: number } | null {
  const { usableW, usableH, gap, targetPerSheet, sampleDims, mode } = params;
  const N = Math.max(1, Math.min(100, Math.floor(targetPerSheet)));
  const g = Math.max(0, gap);
  if (usableW <= EPS || usableH <= EPS || sampleDims.length === 0) return null;

  let best: {
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
    avgArea: number;
    exactGrid: boolean;
    aspectDiff: number;
  } | null = null;

  for (let cols = 1; cols <= N; cols++) {
    const rows = Math.ceil(N / cols);
    // Prune grids with an entirely redundant column
    if ((cols - 1) * rows >= N) continue;

    const cellW = (usableW - (cols - 1) * g) / cols;
    const cellH = (usableH - (rows - 1) * g) / rows;
    if (cellW <= EPS || cellH <= EPS) continue;

    let totalArea = 0;
    let validCount = 0;
    for (const d of sampleDims) {
      const fitted = fitUnitInCell({ w: d.w, h: d.h, cellW, cellH, mode });
      if (fitted) {
        totalArea += fitted.area;
        validCount++;
      }
    }
    if (validCount === 0) continue;

    const avgArea = totalArea / validCount;
    const exactGrid = cols * rows === N;
    const aspectDiff = Math.abs(cols - rows);

    if (
      !best ||
      avgArea > best.avgArea + 1e-4 ||
      (Math.abs(avgArea - best.avgArea) <= 1e-4 && exactGrid && !best.exactGrid) ||
      (Math.abs(avgArea - best.avgArea) <= 1e-4 &&
        exactGrid === best.exactGrid &&
        aspectDiff < best.aspectDiff)
    ) {
      best = { cols, rows, cellW, cellH, avgArea, exactGrid, aspectDiff };
    }
  }

  return best
    ? { cols: best.cols, rows: best.rows, cellW: best.cellW, cellH: best.cellH }
    : null;
}

export function calculateTargetPerSheetLayout(
  params: CalculateMultiLayoutParams & { targetPerSheet: number; maxSheets?: number }
): MultiSheetLayoutResult {
  const {
    mediaW,
    mediaH,
    margin,
    gap,
    files,
    mode,
    autoCenter,
    targetPerSheet,
    maxSheets = 200,
  } = params;

  const N = Math.max(1, Math.min(100, Math.floor(targetPerSheet)));
  const g = Math.max(0, gap);
  const W = Math.max(0, mediaW - 2 * margin);
  const H = Math.max(0, mediaH - 2 * margin);

  const placedByFile: Record<string, number> = {};
  const requestedByFile: Record<string, number> = {};
  const sheetIndicesByFile: Record<string, number[]> = {};
  files.forEach((f) => {
    placedByFile[f.id] = 0;
    requestedByFile[f.id] =
      f.qtyMode === 'exact' ? Math.max(0, Math.min(400, Math.floor(f.qty))) : 0;
    sheetIndicesByFile[f.id] = [];
  });

  const validFiles = files
    .map((f, idx) => ({ ...f, fileIndex: idx }))
    .filter((f) => f.w > 0 && f.h > 0);

  if (validFiles.length === 0 || W <= EPS || H <= EPS) {
    const totalRequested = Object.values(requestedByFile).reduce((a, b) => a + b, 0);
    return {
      sheets: [],
      totalSheets: 0,
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
      sheetIndicesByFile,
      maxPerSheet: 0,
    };
  }

  // Build ordered unit stream for N-up imposition
  const unitStream: PackUnit[] = [];
  const fillFiles = validFiles.filter((f) => f.qtyMode === 'fill');

  if (validFiles.length === 1 && validFiles[0].qtyMode === 'fill') {
    const f = validFiles[0];
    requestedByFile[f.id] = N;
    for (let k = 0; k < N; k++) {
      unitStream.push({ fileId: f.id, fileIndex: f.fileIndex, w: f.w, h: f.h });
    }
  } else {
    for (const f of validFiles) {
      if (f.qtyMode !== 'exact') continue;
      const count = requestedByFile[f.id] ?? 0;
      for (let k = 0; k < count; k++) {
        unitStream.push({ fileId: f.id, fileIndex: f.fileIndex, w: f.w, h: f.h });
      }
    }

    if (fillFiles.length > 0) {
      if (unitStream.length === 0) {
        // Fill 1 sheet of N slots round-robin across fill files
        for (let k = 0; k < N; k++) {
          const f = fillFiles[k % fillFiles.length];
          unitStream.push({ fileId: f.id, fileIndex: f.fileIndex, w: f.w, h: f.h });
        }
      } else {
        const remainder = unitStream.length % N;
        if (remainder > 0) {
          const slotsLeft = N - remainder;
          for (let k = 0; k < slotsLeft; k++) {
            const f = fillFiles[k % fillFiles.length];
            unitStream.push({ fileId: f.id, fileIndex: f.fileIndex, w: f.w, h: f.h });
          }
        }
      }
    }
  }

  const totalExactRequested = validFiles.reduce(
    (sum, f) => sum + (f.qtyMode === 'exact' ? requestedByFile[f.id] ?? 0 : 0),
    0
  );
  const totalRequested =
    validFiles.length === 1 && validFiles[0].qtyMode === 'fill'
      ? N
      : totalExactRequested;

  if (unitStream.length === 0) {
    return {
      sheets: [],
      totalSheets: 0,
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
      sheetIndicesByFile,
      maxPerSheet: 0,
    };
  }

  const sampleDims = unitStream.slice(0, N).map((u) => ({ w: u.w, h: u.h }));
  const grid = findOptimalNUpGrid({
    usableW: W,
    usableH: H,
    gap: g,
    targetPerSheet: N,
    sampleDims,
    mode,
  });

  if (!grid) {
    return {
      sheets: [],
      totalSheets: 0,
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
      sheetIndicesByFile,
      maxPerSheet: 0,
    };
  }

  const maxUnits = maxSheets * N;
  const cappedStream = unitStream.slice(0, maxUnits);

  // Pre-fit every unit inside (cellW, cellH) and compute uniform slot box so all sheets share identical cut dimensions
  const fittedUnits = cappedStream.map((u) => {
    const fitted = fitUnitInCell({
      w: u.w,
      h: u.h,
      cellW: grid.cellW,
      cellH: grid.cellH,
      mode,
    })!;
    return { unit: u, fitted };
  });

  let slotW = 0;
  let slotH = 0;
  for (const entry of fittedUnits) {
    slotW = Math.max(slotW, entry.fitted.w);
    slotH = Math.max(slotH, entry.fitted.h);
  }

  const gridW = grid.cols * slotW + (grid.cols - 1) * g;
  const gridH = grid.rows * slotH + (grid.rows - 1) * g;
  const offX = autoCenter ? margin + Math.max(0, (W - gridW) / 2) : margin;
  const offY = autoCenter ? margin + Math.max(0, (H - gridH) / 2) : margin;

  const sheets: SheetLayout[] = [];
  let totalPlaced = 0;
  let maxPerSheet = 0;

  for (let start = 0; start < fittedUnits.length; start += N) {
    const slice = fittedUnits.slice(start, start + N);
    const sheetIdx = sheets.length;
    const sheetItems: PlacedLayoutItem[] = [];
    const sheetPlacedCounts: Record<string, number> = {};

    slice.forEach(({ unit, fitted }, slotIdx) => {
      const row = Math.floor(slotIdx / grid.cols);
      const col = slotIdx % grid.cols;
      const cellOriginX = offX + col * (slotW + g);
      const cellOriginY = offY + row * (slotH + g);

      sheetItems.push({
        fileId: unit.fileId,
        fileIndex: unit.fileIndex,
        activeW: fitted.activeW,
        activeH: fitted.activeH,
        x: cellOriginX + (slotW - fitted.w) / 2,
        y: cellOriginY + (slotH - fitted.h) / 2,
        w: fitted.w,
        h: fitted.h,
        rotated: fitted.rotated,
      });

      sheetPlacedCounts[unit.fileId] = (sheetPlacedCounts[unit.fileId] ?? 0) + 1;
      placedByFile[unit.fileId] = (placedByFile[unit.fileId] ?? 0) + 1;
    });

    for (const fid of Object.keys(sheetPlacedCounts)) {
      if (!sheetIndicesByFile[fid]) sheetIndicesByFile[fid] = [];
      sheetIndicesByFile[fid].push(sheetIdx);
    }

    sheets.push({
      sheetIndex: sheetIdx,
      items: sheetItems,
      placedByFile: sheetPlacedCounts,
    });

    totalPlaced += sheetItems.length;
    maxPerSheet = Math.max(maxPerSheet, sheetItems.length);
  }

  let totalExactPlaced = 0;
  for (const f of validFiles) {
    if (f.qtyMode === 'exact') {
      totalExactPlaced += Math.min(requestedByFile[f.id] ?? 0, placedByFile[f.id] ?? 0);
    }
  }
  const unplacedCount =
    validFiles.length === 1 && validFiles[0].qtyMode === 'fill'
      ? Math.max(0, N - totalPlaced)
      : Math.max(0, totalExactRequested - totalExactPlaced);

  return {
    sheets,
    totalSheets: sheets.length,
    totalRequested,
    totalPlaced,
    unplacedCount,
    placedByFile,
    requestedByFile,
    sheetIndicesByFile,
    maxPerSheet,
    gridCols: grid.cols,
    gridRows: grid.rows,
  };
}

export function calculateMultiSheetLayout(
  params: CalculateMultiLayoutParams & { maxSheets?: number; targetPerSheet?: number | null }
): MultiSheetLayoutResult {
  if (
    typeof params.targetPerSheet === 'number' &&
    Number.isFinite(params.targetPerSheet) &&
    params.targetPerSheet >= 1
  ) {
    return calculateTargetPerSheetLayout({
      ...params,
      targetPerSheet: params.targetPerSheet,
    });
  }

  const { mediaW, mediaH, margin, gap, files, mode, autoCenter, maxSheets = 200 } = params;

  const placedByFile: Record<string, number> = {};
  const requestedByFile: Record<string, number> = {};
  const sheetIndicesByFile: Record<string, number[]> = {};
  const fileIndexById = new Map<string, number>();

  files.forEach((f, idx) => {
    placedByFile[f.id] = 0;
    requestedByFile[f.id] = f.qtyMode === 'exact' ? Math.max(0, Math.min(400, Math.floor(f.qty))) : 0;
    sheetIndicesByFile[f.id] = [];
    fileIndexById.set(f.id, idx);
  });

  const totalRequested = Object.values(requestedByFile).reduce((a, b) => a + b, 0);

  const W = Math.max(0, mediaW - 2 * margin);
  const H = Math.max(0, mediaH - 2 * margin);

  if (files.length === 0 || W <= 0 || H <= 0) {
    return {
      sheets: [],
      totalSheets: 0,
      totalRequested,
      totalPlaced: 0,
      unplacedCount: totalRequested,
      placedByFile,
      requestedByFile,
      sheetIndicesByFile,
      maxPerSheet: 0,
    };
  }

  // Optimal single-file full-sheet fast path
  if (files.length === 1 && files[0].qtyMode === 'fill') {
    const single = calculateMultiFileLayout(params);
    if (single.items.length === 0) {
      return {
        sheets: [],
        totalSheets: 0,
        totalRequested: 0,
        totalPlaced: 0,
        unplacedCount: 0,
        placedByFile,
        requestedByFile,
        sheetIndicesByFile,
        maxPerSheet: 0,
      };
    }
    sheetIndicesByFile[files[0].id] = [0];
    return {
      sheets: [
        {
          sheetIndex: 0,
          items: single.items,
          placedByFile: { ...single.placedByFile },
        },
      ],
      totalSheets: 1,
      totalRequested: single.items.length,
      totalPlaced: single.items.length,
      unplacedCount: 0,
      placedByFile: single.placedByFile,
      requestedByFile: single.requestedByFile,
      sheetIndicesByFile,
      maxPerSheet: single.items.length,
    };
  }

  const remainingByFile: Record<string, number> = { ...requestedByFile };
  const fillFiles = files.filter((f) => f.qtyMode === 'fill');

  // Identify whether each file can fit even 1 copy on an empty sheet
  const canFitOnEmptySheet = (f: MultiFilePackSpec): boolean => {
    if (f.w <= 0 || f.h <= 0) return false;
    const fitNormal = (mode === 'auto' || mode === 'normal') && f.w <= W + EPS && f.h <= H + EPS;
    const fitRot = (mode === 'auto' || mode === 'rotated') && f.h <= W + EPS && f.w <= H + EPS;
    return fitNormal || fitRot;
  };

  const hasRemainingFitExact = () =>
    files.some((f) => f.qtyMode === 'exact' && (remainingByFile[f.id] ?? 0) > 0 && canFitOnEmptySheet(f));

  const sheets: SheetLayout[] = [];
  let totalExactPlaced = 0;
  let totalPlaced = 0;
  let maxPerSheet = 0;

  while (sheets.length < maxSheets) {
    const exactSpecs: MultiFilePackSpec[] = [];
    for (const f of files) {
      if (f.qtyMode === 'exact' && (remainingByFile[f.id] ?? 0) > 0 && canFitOnEmptySheet(f)) {
        exactSpecs.push({ ...f, qty: remainingByFile[f.id] });
      }
    }

    if (exactSpecs.length === 0) {
      // No remaining exact items: if no sheets yet and there are fill files, create 1 fill sheet
      if (sheets.length === 0 && fillFiles.length > 0) {
        const fillOnly = calculateMultiFileLayout({
          mediaW,
          mediaH,
          margin,
          gap,
          files: fillFiles,
          mode,
          autoCenter,
        });
        if (fillOnly.items.length > 0) {
          const remapped = fillOnly.items.map((it) => ({
            ...it,
            fileIndex: fileIndexById.get(it.fileId) ?? it.fileIndex,
          }));
          const sheetIdx = 0;
          sheets.push({
            sheetIndex: sheetIdx,
            items: remapped,
            placedByFile: { ...fillOnly.placedByFile },
          });
          for (const [fid, cnt] of Object.entries(fillOnly.placedByFile)) {
            if (cnt > 0) {
              placedByFile[fid] = (placedByFile[fid] ?? 0) + cnt;
              sheetIndicesByFile[fid]?.push(sheetIdx);
            }
          }
          totalPlaced += remapped.length;
          maxPerSheet = Math.max(maxPerSheet, remapped.length);
        }
      }
      break;
    }

    // First pack exact items onto this sheet (keep fill files only if this sheet finishes all remaining exact items)
    const sheetPack = calculateMultiFileLayout({
      mediaW,
      mediaH,
      margin,
      gap,
      files: exactSpecs,
      mode,
      autoCenter,
    });

    if (sheetPack.items.length === 0) {
      break;
    }

    // Check if any exact items will remain after this sheet
    let willHaveMoreExact = false;
    for (const f of exactSpecs) {
      const placedNow = sheetPack.placedByFile[f.id] ?? 0;
      if ((remainingByFile[f.id] ?? 0) - placedNow > 0) {
        willHaveMoreExact = true;
        break;
      }
    }

    // If this is the final sheet and fill files exist, re-pack with fill files to utilize leftover space
    let finalSheetPack = sheetPack;
    if (!willHaveMoreExact && fillFiles.length > 0) {
      const withFill = calculateMultiFileLayout({
        mediaW,
        mediaH,
        margin,
        gap,
        files: [...exactSpecs, ...fillFiles],
        mode,
        autoCenter,
      });
      if (withFill.totalPlaced >= sheetPack.totalPlaced) {
        finalSheetPack = withFill;
      }
    }

    const sheetIdx = sheets.length;
    const remappedItems: PlacedLayoutItem[] = finalSheetPack.items.map((it) => ({
      ...it,
      fileIndex: fileIndexById.get(it.fileId) ?? it.fileIndex,
    }));

    const sheetPlacedCounts: Record<string, number> = {};
    for (const it of remappedItems) {
      sheetPlacedCounts[it.fileId] = (sheetPlacedCounts[it.fileId] ?? 0) + 1;
    }

    sheets.push({
      sheetIndex: sheetIdx,
      items: remappedItems,
      placedByFile: sheetPlacedCounts,
    });

    for (const [fid, cnt] of Object.entries(sheetPlacedCounts)) {
      if (cnt <= 0) continue;
      placedByFile[fid] = (placedByFile[fid] ?? 0) + cnt;
      if (!sheetIndicesByFile[fid]) sheetIndicesByFile[fid] = [];
      sheetIndicesByFile[fid].push(sheetIdx);

      const isExact = (requestedByFile[fid] ?? 0) > 0;
      if (isExact) {
        const deduct = Math.min(remainingByFile[fid] ?? 0, cnt);
        remainingByFile[fid] = (remainingByFile[fid] ?? 0) - deduct;
        totalExactPlaced += deduct;
      }
    }

    totalPlaced += remappedItems.length;
    maxPerSheet = Math.max(maxPerSheet, remappedItems.length);

    if (!hasRemainingFitExact()) {
      break;
    }
  }

  return {
    sheets,
    totalSheets: sheets.length,
    totalRequested,
    totalPlaced,
    unplacedCount: Math.max(0, totalRequested - totalExactPlaced),
    placedByFile,
    requestedByFile,
    sheetIndicesByFile,
    maxPerSheet,
  };
}


