import JSZip from 'jszip';
import { PDFDocument, type PDFEmbeddedPage, type PDFImage, degrees, rgb } from 'pdf-lib';
import type { LoadedDesignFile, SheetLayout } from '../types/layout';
import { cmToPt, sanitizeFilename, shouldDrawCropMarksForItem } from './layoutEngine';

export function buildSheetFilename(params: {
  rawOutputName: string;
  sheetIndex: number;
  totalSheets: number;
  ext: 'pdf' | 'png';
}): string {
  const baseOutName = sanitizeFilename(params.rawOutputName);
  if (params.totalSheets <= 1) {
    return `${baseOutName}.${params.ext}`;
  }
  const padLen = params.totalSheets >= 100 ? 3 : 2;
  const num = String(params.sheetIndex + 1).padStart(padLen, '0');
  return `${baseOutName}_Lembar${num}.${params.ext}`;
}

export async function buildPdfBytesForSheets(params: {
  filesById: Map<string, Pick<LoadedDesignFile, 'fileType' | 'originalBytes'>>;
  sheets: SheetLayout[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
}): Promise<Uint8Array> {
  const {
    filesById,
    sheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng = true,
  } = params;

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

  return pdfDoc.save();
}

export async function buildSeparatePDFsZipBytes(params: {
  filesById: Map<string, Pick<LoadedDesignFile, 'fileType' | 'originalBytes'>>;
  sheets: SheetLayout[];
  mediaW: number;
  mediaH: number;
  cropMarks: boolean;
  allowCropMarksOnPng?: boolean;
  rawOutputName: string;
  onProgress?: (current: number, total: number) => void;
}): Promise<{ zipBytes: Uint8Array; zipName: string; fileNames: string[] }> {
  const {
    filesById,
    sheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng = true,
    rawOutputName,
    onProgress,
  } = params;

  const nonEmptySheets = sheets.filter((s) => s.items.length > 0);
  const zip = new JSZip();
  const fileNames: string[] = [];

  for (let i = 0; i < nonEmptySheets.length; i++) {
    const sheet = nonEmptySheets[i];
    onProgress?.(i + 1, nonEmptySheets.length);
    const pdfBytes = await buildPdfBytesForSheets({
      filesById,
      sheets: [sheet],
      mediaW,
      mediaH,
      cropMarks,
      allowCropMarksOnPng,
    });
    const fileName = buildSheetFilename({
      rawOutputName,
      sheetIndex: i,
      totalSheets: nonEmptySheets.length,
      ext: 'pdf',
    });
    fileNames.push(fileName);
    zip.file(fileName, pdfBytes, { compression: 'STORE' });
  }

  const baseName = sanitizeFilename(rawOutputName);
  const zipName = `${baseName}_${nonEmptySheets.length}File_PDF.zip`;
  const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' });
  return { zipBytes, zipName, fileNames };
}
