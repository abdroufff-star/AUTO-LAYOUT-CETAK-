import { PDFDocument, type PDFEmbeddedPage, type PDFImage, degrees, rgb } from 'pdf-lib';
import type { LoadedDesignFile, PlacedLayoutItem, SheetLayout } from '../types/layout';
import { injectPngPhys300Dpi } from './binaryMetadata';
import { renderItemsToContext } from './fileProcessor';
import { cmToPt, sanitizeFilename, shouldDrawCropMarksForItem } from './layoutEngine';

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
  const {
    filesById,
    sheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng = true,
    rawOutputName,
  } = params;
  const outName = sanitizeFilename(rawOutputName);

  const pdfDoc = await PDFDocument.create();
  const pageW = cmToPt(mediaW);
  const pageH = cmToPt(mediaH);

  const embeddedPages = new Map<string, PDFEmbeddedPage>();
  const embeddedImages = new Map<string, PDFImage>();

  const uniqueFileIds = Array.from(
    new Set(sheets.flatMap((sheet) => sheet.items.map((it) => it.fileId)))
  );
  for (const fileId of uniqueFileIds) {
    const file = filesById.get(fileId);
    if (!file) continue;
    if (file.fileType === 'pdf') {
      const [srcPage] = await pdfDoc.embedPdf(file.originalBytes, [0]);
      embeddedPages.set(fileId, srcPage);
    } else if (file.fileType === 'png') {
      const img = await pdfDoc.embedPng(file.originalBytes);
      embeddedImages.set(fileId, img);
    } else if (file.fileType === 'jpeg') {
      const img = await pdfDoc.embedJpg(file.originalBytes);
      embeddedImages.set(fileId, img);
    }
  }

  for (const sheet of sheets) {
    if (sheet.items.length === 0) continue;
    const page = pdfDoc.addPage([pageW, pageH]);

    for (const item of sheet.items) {
      const left = cmToPt(item.x);
      const bottom = cmToPt(mediaH - item.y - item.h);
      const boxW = cmToPt(item.w);
      const boxH = cmToPt(item.h);
      const origPtW = cmToPt(item.activeW);
      const origPtH = cmToPt(item.activeH);

      const drawOpts = item.rotated
        ? { x: left + boxW, y: bottom, width: origPtW, height: origPtH, rotate: degrees(90) }
        : { x: left, y: bottom, width: origPtW, height: origPtH, rotate: degrees(0) };

      const embPage = embeddedPages.get(item.fileId);
      const embImg = embeddedImages.get(item.fileId);

      if (embPage) {
        page.drawPage(embPage, drawOpts);
      } else if (embImg) {
        page.drawImage(embImg, drawOpts);
      }

      // 0.15 mm vector crop marks (~0.425 pt) — PNG files skip automatically unless enabled
      const itemFileType = filesById.get(item.fileId)?.fileType;
      if (
        shouldDrawCropMarksForItem({
          cropMarks,
          fileType: itemFileType,
          allowCropMarksOnPng,
        })
      ) {
        const m = Math.min(cmToPt(0.25), Math.min(boxW, boxH) * 0.15);
        const lineOpts = { thickness: 0.425, color: rgb(0.25, 0.25, 0.25) };

        page.drawLine({
          start: { x: left, y: bottom + m },
          end: { x: left, y: bottom },
          ...lineOpts,
        });
        page.drawLine({
          start: { x: left, y: bottom },
          end: { x: left + m, y: bottom },
          ...lineOpts,
        });

        page.drawLine({
          start: { x: left + boxW - m, y: bottom },
          end: { x: left + boxW, y: bottom },
          ...lineOpts,
        });
        page.drawLine({
          start: { x: left + boxW, y: bottom },
          end: { x: left + boxW, y: bottom + m },
          ...lineOpts,
        });

        page.drawLine({
          start: { x: left, y: bottom + boxH - m },
          end: { x: left, y: bottom + boxH },
          ...lineOpts,
        });
        page.drawLine({
          start: { x: left, y: bottom + boxH },
          end: { x: left + m, y: bottom + boxH },
          ...lineOpts,
        });

        page.drawLine({
          start: { x: left + boxW - m, y: bottom + boxH },
          end: { x: left + boxW, y: bottom + boxH },
          ...lineOpts,
        });
        page.drawLine({
          start: { x: left + boxW, y: bottom + boxH },
          end: { x: left + boxW, y: bottom + boxH - m },
          ...lineOpts,
        });
      }
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  triggerDownload(blob, `${outName}.pdf`);
  return `${outName}.pdf`;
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

  const baseOutName = sanitizeFilename(rawOutputName);
  const outName = totalSheets > 1 ? `${baseOutName}_Lembar${sheetNumber}` : baseOutName;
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
    } else {
      highResSources.set(fileId, file.previewCanvasSrc);
    }
  }

  const offCanvas = document.createElement('canvas');
  offCanvas.width = outW;
  offCanvas.height = outH;
  const ctx = offCanvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas 2D tidak tersedia.');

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
  const physBytes = injectPngPhys300Dpi(rawBuf);
  const finalBlob = new Blob([physBytes.slice().buffer], { type: 'image/png' });
  triggerDownload(finalBlob, `${outName}.png`);
  return `${outName}.png`;
}
