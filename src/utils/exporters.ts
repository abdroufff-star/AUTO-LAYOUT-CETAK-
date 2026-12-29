import JSZip from 'jszip';
import type { LoadedDesignFile, PlacedLayoutItem, SheetLayout } from '../types/layout';
import { injectPngPhys300Dpi } from './binaryMetadata';
import { renderItemsToContext } from './fileProcessor';
import { sanitizeFilename } from './layoutEngine';
import {
  buildPdfBytesForSheets,
  buildSeparatePDFsZipBytes,
  buildSheetFilename,
} from './pdfBatchBuilder';

export { buildPdfBytesForSheets, buildSeparatePDFsZipBytes, buildSheetFilename };

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportPDFLossless(params: {
  filesById: Map<string, LoadedDesignFile>;
  sheets: SheetLayout[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
  rawOutputName: string;
}): Promise<string> {
  const outName = sanitizeFilename(params.rawOutputName);
  const pdfBytes = await buildPdfBytesForSheets(params);
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  triggerDownload(blob, `${outName}.pdf`);
  return `${outName}.pdf`;
}

export async function exportSeparatePDFsZip(params: {
  filesById: Map<string, LoadedDesignFile>;
  sheets: SheetLayout[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
  rawOutputName: string;
  onProgress?: (current: number, total: number) => void;
}): Promise<{ zipName: string; fileCount: number }> {
  const { zipBytes, zipName, fileNames } = await buildSeparatePDFsZipBytes(params);
  const blob = new Blob([zipBytes.slice().buffer], { type: 'application/zip' });
  triggerDownload(blob, zipName);
  return { zipName, fileCount: fileNames.length };
}

async function renderSheetToPng300DpiBytes(params: {
  filesById: Map<string, LoadedDesignFile>;
  items: PlacedLayoutItem[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng: boolean;
  pngTransparent: boolean;
  pdfCanvasCache?: Map<string, HTMLCanvasElement>;
}): Promise<Uint8Array> {
  const {
    filesById,
    items,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    pngTransparent,
    pdfCanvasCache,
  } = params;

  const outW = Math.round((mediaW / 2.54) * 300);
  const outH = Math.round((mediaH / 2.54) * 300);
  const pxPerCm = 300 / 2.54;

  const highResSources = new Map<string, HTMLCanvasElement>();
  const uniqueFileIds = Array.from(new Set(items.map((it) => it.fileId)));

  for (const fileId of uniqueFileIds) {
    const file = filesById.get(fileId);
    if (!file) continue;

    if (file.fileType === 'pdf' && file.pdfDocProxy) {
      const sampleItem = items.find((it) => it.fileId === fileId);
      const targetW = sampleItem?.activeW ?? file.origW;
      const targetH = sampleItem?.activeH ?? file.origH;
      const cacheKey = `${fileId}_${targetW.toFixed(2)}x${targetH.toFixed(2)}_${pngTransparent ? 't' : 'w'}`;
      const cached = pdfCanvasCache?.get(cacheKey);
      if (cached) {
        highResSources.set(fileId, cached);
        continue;
      }

      const page = await file.pdfDocProxy.getPage(1);
      const vp1 = page.getViewport({ scale: 1 });
      const scale = Math.max((targetW * pxPerCm) / vp1.width, (targetH * pxPerCm) / vp1.height);
      const vpHigh = page.getViewport({ scale });

      const pdfCanvas = document.createElement('canvas');
      pdfCanvas.width = Math.round(vpHigh.width);
      pdfCanvas.height = Math.round(vpHigh.height);
      const pCtx = pdfCanvas.getContext('2d');
      if (!pCtx) throw new Error('Kanvas 2D tidak tersedia.');

      if (!pngTransparent) {
        pCtx.fillStyle = '#ffffff';
        pCtx.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
      }

      await page.render({
        canvasContext: pCtx,
        canvas: pdfCanvas,
        viewport: vpHigh,
        background: pngTransparent ? 'rgba(0,0,0,0)' : '#ffffff',
      }).promise;
      highResSources.set(fileId, pdfCanvas);
      pdfCanvasCache?.set(cacheKey, pdfCanvas);
    } else {
      highResSources.set(fileId, file.previewCanvasSrc);
    }
  }

  const offCanvas = document.createElement('canvas');
  offCanvas.width = outW;
  offCanvas.height = outH;
  const ctx = offCanvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas 2D tidak tersedia.');

  try {
    if (!pngTransparent) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.clearRect(0, 0, outW, outH);
    }

    const fileTypesByFileId = new Map<string, 'pdf' | 'png' | 'jpeg'>();
    filesById.forEach((f, id) => {
      fileTypesByFileId.set(id, f.fileType);
    });

    renderItemsToContext({
      ctx,
      sourcesByFileId: highResSources,
      items,
      originX: 0,
      originY: 0,
      pxPerCm,
      cropMarks,
      isHighRes: true,
      showFileBadges: false,
      fileTypesByFileId,
      allowCropMarksOnPng,
    });

    const rawBlob = await new Promise<Blob | null>((res) => offCanvas.toBlob(res, 'image/png'));
    if (!rawBlob) throw new Error('Gagal membuat PNG 300 DPI.');

    const rawBuf = await rawBlob.arrayBuffer();
    return injectPngPhys300Dpi(rawBuf);
  } finally {
    // Release backing bitmap memory immediately between sheets
    offCanvas.width = 0;
    offCanvas.height = 0;
  }
}

export async function exportPNG300Dpi(params: {
  filesById: Map<string, LoadedDesignFile>;
  items: PlacedLayoutItem[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
  pngTransparent: boolean;
  rawOutputName: string;
  sheetNumber?: number;
  totalSheets?: number;
}): Promise<string> {
  const {
    filesById,
    items,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng = true,
    pngTransparent,
    rawOutputName,
    sheetNumber = 1,
    totalSheets = 1,
  } = params;

  const physBytes = await renderSheetToPng300DpiBytes({
    filesById,
    items,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    pngTransparent,
  });

  const fileName = buildSheetFilename({
    rawOutputName,
    sheetIndex: sheetNumber - 1,
    totalSheets,
    ext: 'png',
  });
  const finalBlob = new Blob([physBytes.slice().buffer], { type: 'image/png' });
  triggerDownload(finalBlob, fileName);
  return fileName;
}

export async function exportSeparatePNGsZip(params: {
  filesById: Map<string, LoadedDesignFile>;
  sheets: SheetLayout[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
  pngTransparent: boolean;
  rawOutputName: string;
  onProgress?: (current: number, total: number) => void;
}): Promise<{ zipName: string; fileCount: number }> {
  const {
    filesById,
    sheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng = true,
    pngTransparent,
    rawOutputName,
    onProgress,
  } = params;

  const nonEmptySheets = sheets.filter((s) => s.items.length > 0);
  const zip = new JSZip();
  const pdfCanvasCache = new Map<string, HTMLCanvasElement>();

  try {
    for (let i = 0; i < nonEmptySheets.length; i++) {
      const sheet = nonEmptySheets[i];
      onProgress?.(i + 1, nonEmptySheets.length);
      const pngBytes = await renderSheetToPng300DpiBytes({
        filesById,
        items: sheet.items,
        mediaW,
        mediaH,
        cropMarks,
        allowCropMarksOnPng,
        pngTransparent,
        pdfCanvasCache,
      });
      const fileName = buildSheetFilename({
        rawOutputName,
        sheetIndex: i,
        totalSheets: nonEmptySheets.length,
        ext: 'png',
      });
      zip.file(fileName, pngBytes, { compression: 'STORE' });
    }
  } finally {
    pdfCanvasCache.forEach((canvas) => {
      canvas.width = 0;
      canvas.height = 0;
    });
    pdfCanvasCache.clear();
  }

  const baseName = sanitizeFilename(rawOutputName);
  const zipName = `${baseName}_${nonEmptySheets.length}File_PNG300DPI.zip`;
  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  triggerDownload(zipBlob, zipName);
  return { zipName, fileCount: nonEmptySheets.length };
}
