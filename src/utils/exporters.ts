import { PDFDocument, degrees, rgb } from 'pdf-lib';
import type { LayoutItem, LoadedDesignFile } from '../types/layout';
import { injectPngPhys300Dpi } from './binaryMetadata';
import { renderItemsToContext } from './fileProcessor';
import { cmToPt, sanitizeFilename } from './layoutEngine';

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
  file: LoadedDesignFile;
  items: LayoutItem[];
  mediaW: number;
  mediaH: number;
  activeW: number;
  activeH: number;
  cropMarks: boolean;
  rawOutputName: string;
}): Promise<string> {
  const { file, items, mediaW, mediaH, activeW, activeH, cropMarks, rawOutputName } = params;
  const outName = sanitizeFilename(rawOutputName);

  const pdfDoc = await PDFDocument.create();
  const pageW = cmToPt(mediaW);
  const pageH = cmToPt(mediaH);
  const page = pdfDoc.addPage([pageW, pageH]);

  const origPtW = cmToPt(activeW);
  const origPtH = cmToPt(activeH);

  let embeddedPage = null;
  let embeddedImage = null;

  if (file.fileType === 'pdf') {
    const [srcPage] = await pdfDoc.embedPdf(file.originalBytes, [0]);
    embeddedPage = srcPage;
  } else if (file.fileType === 'png') {
    embeddedImage = await pdfDoc.embedPng(file.originalBytes);
  } else if (file.fileType === 'jpeg') {
    embeddedImage = await pdfDoc.embedJpg(file.originalBytes);
  }

  for (const item of items) {
    const left = cmToPt(item.x);
    const bottom = cmToPt(mediaH - item.y - item.h);
    const boxW = cmToPt(item.w);
    const boxH = cmToPt(item.h);

    const drawOpts = item.rotated
      ? { x: left + boxW, y: bottom, width: origPtW, height: origPtH, rotate: degrees(90) }
      : { x: left, y: bottom, width: origPtW, height: origPtH, rotate: degrees(0) };

    if (embeddedPage) {
      page.drawPage(embeddedPage, drawOpts);
    } else if (embeddedImage) {
      page.drawImage(embeddedImage, drawOpts);
    }

    // 0.15 mm vector crop marks (~0.425 pt)
    if (cropMarks) {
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

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  triggerDownload(blob, `${outName}.pdf`);
  return `${outName}.pdf`;
}

export async function exportPNG300Dpi(params: {
  file: LoadedDesignFile;
  items: LayoutItem[];
  mediaW: number;
  mediaH: number;
  activeW: number;
  activeH: number;
  cropMarks: boolean;
  pngTransparent: boolean;
  rawOutputName: string;
}): Promise<string> {
  const {
    file,
    items,
    mediaW,
    mediaH,
    activeW,
    activeH,
    cropMarks,
    pngTransparent,
    rawOutputName,
  } = params;

  const outName = sanitizeFilename(rawOutputName);
  const outW = Math.round((mediaW / 2.54) * 300);
  const outH = Math.round((mediaH / 2.54) * 300);
  const pxPerCm = 300 / 2.54;

  let highResSource: HTMLCanvasElement = file.previewCanvasSrc;

  if (file.fileType === 'pdf' && file.pdfDocProxy) {
    const page = await file.pdfDocProxy.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = Math.max((activeW * pxPerCm) / vp1.width, (activeH * pxPerCm) / vp1.height);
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
    highResSource = pdfCanvas;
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

  renderItemsToContext({
    ctx,
    sourceCanvas: highResSource,
    items,
    activeW,
    activeH,
    originX: 0,
    originY: 0,
    pxPerCm,
    cropMarks,
    isHighRes: true,
  });

  const rawBlob = await new Promise<Blob | null>((res) => offCanvas.toBlob(res, 'image/png'));
  if (!rawBlob) throw new Error('Gagal membuat PNG 300 DPI.');

  const rawBuf = await rawBlob.arrayBuffer();
  const physBytes = injectPngPhys300Dpi(rawBuf);
  const finalBlob = new Blob([physBytes.slice().buffer], { type: 'image/png' });
  triggerDownload(finalBlob, `${outName}.png`);
  return `${outName}.png`;
}
