import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { LoadedDesignFile, PlacedLayoutItem } from '../types/layout';
import { parseJpegDpi, parsePngPhys } from './binaryMetadata';
import {
  getFileAccentColor,
  getFileBadgeLetter,
  shouldDrawCropMarksForItem,
} from './layoutEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function loadDesignFile(
  file: File,
  assumedDpi: number
): Promise<LoadedDesignFile> {
  const nameLower = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || nameLower.endsWith('.pdf');
  const isPng = file.type === 'image/png' || nameLower.endsWith('.png');
  const isJpeg =
    file.type === 'image/jpeg' ||
    nameLower.endsWith('.jpg') ||
    nameLower.endsWith('.jpeg');

  if (!isPdf && !isPng && !isJpeg) {
    throw new Error('Format tidak didukung. Gunakan PDF, PNG, atau JPG/JPEG.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(arrayBuffer.slice(0));
  const baseName = file.name.replace(/\.(pdf|png|jpg|jpeg)$/i, '');

  if (isPdf) {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
    const page = await pdf.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const wCm = (vp1.width * 2.54) / 72;
    const hCm = (vp1.height * 2.54) / 72;

    const vpPrev = page.getViewport({ scale: 150 / 72 });
    const prevCanvas = document.createElement('canvas');
    prevCanvas.width = Math.round(vpPrev.width);
    prevCanvas.height = Math.round(vpPrev.height);
    const ctx = prevCanvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas 2D tidak tersedia.');

    await page.render({
      canvasContext: ctx,
      canvas: prevCanvas,
      viewport: vpPrev,
      background: 'rgba(0,0,0,0)',
    }).promise;

    return {
      fileType: 'pdf',
      fileName: file.name,
      baseName,
      originalBytes: rawBytes,
      pdfDocProxy: pdf,
      previewCanvasSrc: prevCanvas,
      thumbUrl: prevCanvas.toDataURL('image/png'),
      pixelW: Math.round((wCm / 2.54) * 300),
      pixelH: Math.round((hCm / 2.54) * 300),
      origW: wCm,
      origH: hCm,
      metaSource: `PDF Vektor (${vp1.width.toFixed(1)} × ${vp1.height.toFixed(1)} pt)`,
      missingDpi: false,
    };
  }

  const blob = new Blob([rawBytes], { type: isPng ? 'image/png' : 'image/jpeg' });
  const objUrl = URL.createObjectURL(blob);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Gagal memuat gambar.'));
    image.src = objUrl;
  });

  const pxW = img.naturalWidth;
  const pxH = img.naturalHeight;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = pxW;
  srcCanvas.height = pxH;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Kanvas 2D tidak tersedia.');
  srcCtx.drawImage(img, 0, 0);

  let wCm = 0;
  let hCm = 0;
  let metaSource = '';
  let missingDpi = false;

  if (isPng) {
    const phys = parsePngPhys(arrayBuffer);
    if (phys) {
      wCm = (pxW / phys.ppmX) * 100;
      hCm = (pxH / phys.ppmY) * 100;
      metaSource = phys.source;
    } else {
      missingDpi = true;
      wCm = (pxW / assumedDpi) * 2.54;
      hCm = (pxH / assumedDpi) * 2.54;
      metaSource = `Asumsi ${assumedDpi} DPI (Tanpa pHYs)`;
    }
  } else {
    const jpegDpi = parseJpegDpi(arrayBuffer);
    if (jpegDpi) {
      wCm = (pxW / jpegDpi.dpiX) * 2.54;
      hCm = (pxH / jpegDpi.dpiY) * 2.54;
      metaSource = jpegDpi.source;
    } else {
      missingDpi = true;
      wCm = (pxW / assumedDpi) * 2.54;
      hCm = (pxH / assumedDpi) * 2.54;
      metaSource = `Asumsi ${assumedDpi} DPI (Tanpa JFIF/EXIF)`;
    }
  }

  return {
    fileType: isPng ? 'png' : 'jpeg',
    fileName: file.name,
    baseName,
    originalBytes: rawBytes,
    pdfDocProxy: null,
    previewCanvasSrc: srcCanvas,
    thumbUrl: objUrl,
    pixelW: pxW,
    pixelH: pxH,
    origW: wCm,
    origH: hCm,
    metaSource,
    missingDpi,
  };
}

export function createCheckerboardPattern(
  ctx: CanvasRenderingContext2D
): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 16;
  tile.height = 16;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;
  tCtx.fillStyle = '#ffffff';
  tCtx.fillRect(0, 0, 16, 16);
  tCtx.fillStyle = '#e2e8f0';
  tCtx.fillRect(0, 0, 8, 8);
  tCtx.fillRect(8, 8, 8, 8);
  return ctx.createPattern(tile, 'repeat');
}

export function renderItemsToContext(params: {
  ctx: CanvasRenderingContext2D;
  sourcesByFileId: Map<string, HTMLCanvasElement>;
  items: PlacedLayoutItem[];
  originX: number;
  originY: number;
  pxPerCm: number;
  cropMarks: boolean;
  isHighRes: boolean;
  showFileBadges?: boolean;
  fileTypesByFileId?: Map<string, 'pdf' | 'png' | 'jpeg'>;
  allowCropMarksOnPng?: boolean;
}) {
  const {
    ctx,
    sourcesByFileId,
    items,
    originX,
    originY,
    pxPerCm,
    cropMarks,
    isHighRes,
    showFileBadges = false,
    fileTypesByFileId,
    allowCropMarksOnPng = true,
  } = params;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const sourceCanvas = sourcesByFileId.get(item.fileId) ?? null;
    const x = originX + item.x * pxPerCm;
    const y = originY + item.y * pxPerCm;
    const w = item.w * pxPerCm;
    const h = item.h * pxPerCm;

    if (sourceCanvas) {
      ctx.save();
      if (item.rotated) {
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(sourceCanvas, -h / 2, -w / 2, h, w);
      } else {
        ctx.drawImage(sourceCanvas, x, y, w, h);
      }
      ctx.restore();
    }

    if (!isHighRes) {
      const accent = getFileAccentColor(item.fileIndex);
      ctx.strokeStyle = showFileBadges ? accent : 'rgba(15, 23, 42, 0.22)';
      ctx.lineWidth = showFileBadges ? 1.1 : 0.8;
      ctx.strokeRect(x, y, w, h);

      if (w >= 34 && h >= 18) {
        const letter = getFileBadgeLetter(item.fileIndex);
        const angle = item.rotated ? '90°' : '0°';
        const isCompact = w < 88;
        const label = showFileBadges
          ? isCompact
            ? `${letter} · ${angle}`
            : `${letter} · ${item.activeW.toFixed(1)}×${item.activeH.toFixed(1)} ${angle}`
          : isCompact
            ? angle
            : `${item.activeW.toFixed(1)}×${item.activeH.toFixed(1)} ${angle}`;
        ctx.font = '600 8px "JetBrains Mono", monospace';
        const textW = ctx.measureText(label).width;
        const badgeW = Math.min(w - 4, textW + 7);
        const badgeH = 13;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = showFileBadges ? accent : '#0f172a';
        ctx.fillRect(x + 2, y + 2, badgeW, badgeH);
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 5.5, y + 2 + badgeH / 2, Math.max(8, badgeW - 6));
      }
    }

    const drawCropMarks = shouldDrawCropMarksForItem({
      cropMarks,
      fileType: fileTypesByFileId?.get(item.fileId),
      allowCropMarksOnPng,
    });

    if (drawCropMarks) {
      const markLen = isHighRes
        ? 0.25 * pxPerCm
        : Math.min(pxPerCm * 0.25, Math.min(w, h) * 0.18);
      ctx.strokeStyle = '#334155';
      // 0.15 mm = 0.015 cm
      ctx.lineWidth = isHighRes ? Math.max(1.5, 0.015 * pxPerCm) : 1;
      ctx.beginPath();
      ctx.moveTo(x, y + markLen);
      ctx.lineTo(x, y);
      ctx.lineTo(x + markLen, y);

      ctx.moveTo(x + w - markLen, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + markLen);

      ctx.moveTo(x, y + h - markLen);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + markLen, y + h);

      ctx.moveTo(x + w - markLen, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - markLen);
      ctx.stroke();
    }
  }
}
