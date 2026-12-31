import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLayout,
  calculateMultiFileLayout,
  calculateMultiSheetLayout,
  calculateEffectiveDpi,
  calculatePrintCost,
  cmToPt,
  computeDefaultBatchQty,
  computeDuplicateQty,
  computeLayoutStats,
  computeMultiLayoutStats,
  findFitToOneSheetScale,
  fitCount,
  formatRupiah,
  generateSmartFilename,
  getFileBadgeLetter,
  sanitizeFilename,
  shouldAutoDisableCropMarks,
  shouldDrawCropMarksForItem,
} from './layoutEngine';
import { injectPngPhys300Dpi, parseJpegDpi, parsePngPhys } from './binaryMetadata';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import {
  buildPresetShortTag,
  createSavedMediaPreset,
  deleteSavedMediaPreset,
  parseSavedMediaPresets,
  upsertSavedMediaPreset,
} from './mediaPresets';
import { buildSeparatePDFsZipBytes, buildSheetFilename } from './pdfBatchBuilder';

test('fitCount calculates exact item counts with floating-point tolerance', () => {
  assert.equal(fitCount(31, 10, 0), 3);
  assert.equal(fitCount(47, 7, 0), 6);
  assert.equal(fitCount(20.5, 10, 0.5), 2);
  assert.equal(fitCount(9.9, 10, 0), 0);
});

test('calculateLayout maximizes 10x7 cm items on A3+ (31x47 cm) with mixed 0° and 90°', () => {
  const autoItems = calculateLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    itemW: 10,
    itemH: 7,
    mode: 'auto',
    autoCenter: true,
  });

  // Pure 0° fits 3x6 = 18; Pure 90° fits 4x4 = 16; Mixed 0°+90° fits 19 pcs!
  assert.equal(autoItems.length, 19);

  // Verify no items exceed media bounds and no two items overlap
  for (let i = 0; i < autoItems.length; i++) {
    const a = autoItems[i];
    assert.ok(a.x >= -1e-6 && a.y >= -1e-6);
    assert.ok(a.x + a.w <= 31 + 1e-6);
    assert.ok(a.y + a.h <= 47 + 1e-6);

    for (let j = i + 1; j < autoItems.length; j++) {
      const b = autoItems[j];
      const overlaps =
        a.x < b.x + b.w - 1e-5 &&
        a.x + a.w > b.x + 1e-5 &&
        a.y < b.y + b.h - 1e-5 &&
        a.y + a.h > b.y + 1e-5;
      assert.equal(overlaps, false, `Items ${i} and ${j} should not overlap`);
    }
  }
});

test('calculateLayout respects normal, rotated, margin, gap, and oversize', () => {
  const normalItems = calculateLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    itemW: 10,
    itemH: 7,
    mode: 'normal',
    autoCenter: false,
  });
  assert.equal(normalItems.length, 18);
  assert.equal(normalItems[0].x, 0);
  assert.equal(normalItems[0].y, 0);

  const rotatedItems = calculateLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    itemW: 10,
    itemH: 7,
    mode: 'rotated',
    autoCenter: true,
  });
  assert.equal(rotatedItems.length, 16);
  assert.ok(rotatedItems.every((i) => i.rotated));

  const oversize = calculateLayout({
    mediaW: 21,
    mediaH: 29.7,
    margin: 1,
    gap: 0,
    itemW: 35,
    itemH: 35,
    mode: 'auto',
    autoCenter: true,
  });
  assert.equal(oversize.length, 0);
});

test('cmToPt, sanitizeFilename, generateSmartFilename, and effective DPI', () => {
  assert.ok(Math.abs(cmToPt(2.54) - 72) < 1e-6);
  assert.equal(sanitizeFilename('stiker:baru/01.pdf'), 'stiker_baru_01');
  assert.equal(
    generateSmartFilename({
      baseName: 'ARUNIKA_stiker',
      mediaPresetLabel: 'A3Plus',
      mediaW: 31,
      mediaH: 47,
      pcs: 19,
    }),
    'ARUNIKA_stiker_A3Plus_19pcs'
  );

  const sharp = calculateEffectiveDpi({
    fileType: 'png',
    pixelW: 1181,
    pixelH: 827,
    activeW: 10,
    activeH: 7,
  });
  assert.equal(sharp.tone, 'emerald');
  assert.equal(sharp.dpi, 300);

  const medium = calculateEffectiveDpi({
    fileType: 'png',
    pixelW: 1181,
    pixelH: 827,
    activeW: 15,
    activeH: 10.5,
  });
  assert.equal(medium.tone, 'amber');
  assert.equal(medium.dpi, 200);

  const vector = calculateEffectiveDpi({
    fileType: 'pdf',
    pixelW: 1181,
    pixelH: 827,
    activeW: 50,
    activeH: 35,
  });
  assert.equal(vector.tone, 'emerald');
  assert.equal(vector.dpi, null);
});

test('computeLayoutStats returns accurate area efficiency and 300 DPI dimensions', () => {
  const items = calculateLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    itemW: 10,
    itemH: 7,
    mode: 'auto',
    autoCenter: true,
  });
  const stats = computeLayoutStats({
    items,
    hasFile: true,
    mediaW: 31,
    mediaH: 47,
    activeW: 10,
    activeH: 7,
  });
  assert.equal(stats.count, 19);
  assert.equal(stats.outPxW, 3661);
  assert.equal(stats.outPxH, 5551);
  assert.ok(Math.abs(stats.efficiency - (19 * 70 / (31 * 47)) * 100) < 0.01);
});

test('injectPngPhys300Dpi + parsePngPhys round-trip produces 300 DPI (11811 PPM)', () => {
  // Construct minimal valid PNG header (8-byte sig + 25-byte IHDR + 12-byte IEND)
  const minimalPng = new Uint8Array(8 + 25 + 12);
  minimalPng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  // IHDR length = 13
  minimalPng.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
  // IEND at offset 33
  minimalPng.set([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44], 33);

  const injected = injectPngPhys300Dpi(minimalPng.buffer);
  const parsed = parsePngPhys(injected.buffer as ArrayBuffer);
  assert.ok(parsed !== null);
  assert.equal(parsed.ppmX, 11811);
  assert.equal(parsed.ppmY, 11811);
  assert.equal(Math.round(parsed.dpiX), 300);
});

test('parseJpegDpi extracts JFIF 300 DPI metadata accurately', () => {
  // Minimal SOI + APP0 JFIF segment (units=1 DPI, X=300, Y=300) + EOI
  const buf = new ArrayBuffer(22);
  const dv = new DataView(buf);
  dv.setUint16(0, 0xffd8); // SOI
  dv.setUint16(2, 0xffe0); // APP0
  dv.setUint16(4, 16); // segment length
  // "JFIF\0"
  const bytes = new Uint8Array(buf);
  bytes.set([0x4a, 0x46, 0x49, 0x46, 0x00], 6);
  dv.setUint8(11, 1); // version major
  dv.setUint8(12, 1); // version minor
  dv.setUint8(13, 1); // units = dots per inch
  dv.setUint16(14, 300); // X density
  dv.setUint16(16, 300); // Y density
  dv.setUint16(20, 0xffd9); // EOI

  const parsed = parseJpegDpi(buf);
  assert.ok(parsed !== null);
  assert.equal(parsed.dpiX, 300);
  assert.equal(parsed.dpiY, 300);
});

test('calculatePrintCost computes total cost, total pcs, and unit cost accurately', () => {
  const est = calculatePrintCost({
    sheetCount: 10,
    pricePerSheet: 7500,
    itemsPerSheet: 19,
  });
  assert.equal(est.sheets, 10);
  assert.equal(est.pricePerSheet, 7500);
  assert.equal(est.totalCost, 75000);
  assert.equal(est.totalPcs, 190);
  assert.ok(est.costPerPcs !== null && Math.abs(est.costPerPcs - 75000 / 190) < 1e-6);

  const noFileEst = calculatePrintCost({
    sheetCount: 5,
    pricePerSheet: 5000,
    itemsPerSheet: 0,
  });
  assert.equal(noFileEst.totalCost, 25000);
  assert.equal(noFileEst.totalPcs, 0);
  assert.equal(noFileEst.costPerPcs, null);

  const sanitized = calculatePrintCost({
    sheetCount: -3,
    pricePerSheet: -1000,
    itemsPerSheet: 10,
  });
  assert.equal(sanitized.sheets, 0);
  assert.equal(sanitized.pricePerSheet, 0);
  assert.equal(sanitized.totalCost, 0);
  assert.equal(sanitized.costPerPcs, null);
});

test('formatRupiah formats Indonesian currency cleanly with dot thousand separators', () => {
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(5000), 'Rp 5.000');
  assert.equal(formatRupiah(75000), 'Rp 75.000');
  assert.equal(formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(formatRupiah(394.73), 'Rp 395');
});

test('saved media preset creation, upsert, deletion, and safe JSON parsing work accurately', () => {
  assert.equal(buildPresetShortTag('dtf roll 58 cm!'), 'DtfRoll58Cm');

  const p1 = createSavedMediaPreset({
    id: 'p1',
    name: '  DTF 58 cm  ',
    width: 58,
    height: 100,
    margin: 0.5,
    gap: 0.2,
    createdAt: 1000,
  });
  assert.equal(p1.name, 'DTF 58 cm');
  assert.equal(p1.width, 58);
  assert.equal(p1.margin, 0.5);

  // Reject empty name or invalid dimensions
  assert.throws(() =>
    createSavedMediaPreset({ name: '   ', width: 30, height: 40, margin: 0, gap: 0 })
  );
  assert.throws(() =>
    createSavedMediaPreset({ name: 'Invalid', width: 0.5, height: 40, margin: 0, gap: 0 })
  );

  // Upsert adds new and updates existing by case-insensitive name without duplication
  const firstInsert = upsertSavedMediaPreset([], p1);
  assert.equal(firstInsert.presets.length, 1);
  assert.equal(firstInsert.updated, false);

  const p1Updated = createSavedMediaPreset({
    id: 'p1_new',
    name: 'dtf 58 cm',
    width: 58,
    height: 120,
    margin: 1,
    gap: 0.3,
    createdAt: 2000,
  });
  const secondInsert = upsertSavedMediaPreset(firstInsert.presets, p1Updated);
  assert.equal(secondInsert.presets.length, 1);
  assert.equal(secondInsert.updated, true);
  assert.equal(secondInsert.saved.id, 'p1');
  assert.equal(secondInsert.saved.height, 120);

  // Safe JSON parsing filters corrupted entries
  const parsed = parseSavedMediaPresets(
    JSON.stringify([secondInsert.saved, { id: 'bad', name: '', width: -5, height: 10 }])
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'dtf 58 cm');
  assert.deepEqual(parseSavedMediaPresets('{invalid json'), []);

  // Delete removes target id
  const afterDelete = deleteSavedMediaPreset(secondInsert.presets, 'p1');
  assert.equal(afterDelete.length, 0);
});

test('calculateMultiFileLayout packs File A (10 pcs) + File B (10 pcs) + random File C into 1 sheet with zero overlap', () => {
  const result = calculateMultiFileLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0.5,
    gap: 0.2,
    mode: 'auto',
    autoCenter: true,
    files: [
      { id: 'A', w: 6, h: 6, qtyMode: 'exact', qty: 10 },
      { id: 'B', w: 8, h: 5, qtyMode: 'exact', qty: 10 },
      { id: 'C', w: 4, h: 9, qtyMode: 'exact', qty: 5 },
    ],
  });

  assert.equal(result.totalRequested, 25);
  assert.equal(result.totalPlaced, 25);
  assert.equal(result.unplacedCount, 0);
  assert.equal(result.placedByFile['A'], 10);
  assert.equal(result.placedByFile['B'], 10);
  assert.equal(result.placedByFile['C'], 5);

  // Check bounds, margin, and zero overlap with 0.2 cm gap
  for (let i = 0; i < result.items.length; i++) {
    const a = result.items[i];
    assert.ok(a.x >= 0.5 - 1e-5, 'respects left margin');
    assert.ok(a.y >= 0.5 - 1e-5, 'respects top margin');
    assert.ok(a.x + a.w <= 31 - 0.5 + 1e-5, 'respects right margin');
    assert.ok(a.y + a.h <= 47 - 0.5 + 1e-5, 'respects bottom margin');

    for (let j = i + 1; j < result.items.length; j++) {
      const b = result.items[j];
      const overlaps =
        a.x < b.x + b.w + 0.2 - 1e-4 &&
        a.x + a.w + 0.2 > b.x + 1e-4 &&
        a.y < b.y + b.h + 0.2 - 1e-4 &&
        a.y + a.h + 0.2 > b.y + 1e-4;
      assert.equal(overlaps, false, `Items ${i} and ${j} must not overlap or violate gap`);
    }
  }

  const multiStats = computeMultiLayoutStats({
    items: result.items,
    fileCount: 3,
    mediaW: 31,
    mediaH: 47,
  });
  assert.equal(multiStats.count, 25);
  assert.ok(multiStats.efficiency > 60);
  assert.equal(getFileBadgeLetter(0), 'A');
  assert.equal(getFileBadgeLetter(2), 'C');
});

test('calculateMultiFileLayout supports mixing exact qty files with a fill-remaining file and fit-to-1-sheet scaling', () => {
  // Exact A (10 pcs) + Fill B (fills leftover space on 1 sheet)
  const mixed = calculateMultiFileLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files: [
      { id: 'A', w: 10, h: 7, qtyMode: 'exact', qty: 10 },
      { id: 'B', w: 5, h: 5, qtyMode: 'fill', qty: 0 },
    ],
  });
  assert.equal(mixed.placedByFile['A'], 10);
  assert.ok(mixed.placedByFile['B'] > 10, 'Fill file B should occupy remaining sheet space');
  assert.equal(mixed.unplacedCount, 0);

  // Oversized exact batch: 10x(10x10) + 10x(10x10) = 2000 cm2 > A3+ (1457 cm2) -> needs scaling
  const overflowFiles = [
    { id: 'A', w: 10, h: 10, qtyMode: 'exact' as const, qty: 10 },
    { id: 'B', w: 10, h: 10, qtyMode: 'exact' as const, qty: 10 },
  ];
  const beforeFit = calculateMultiFileLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files: overflowFiles,
  });
  assert.ok(beforeFit.unplacedCount > 0);

  const scale = findFitToOneSheetScale({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    files: overflowFiles,
    mode: 'auto',
  });
  assert.ok(scale !== null && scale > 0.5 && scale < 1);

  const afterFit = calculateMultiFileLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files: overflowFiles.map((f) => ({
      ...f,
      w: Number((f.w * scale!).toFixed(2)),
      h: Number((f.h * scale!).toFixed(2)),
    })),
  });
  assert.equal(afterFit.unplacedCount, 0);
  assert.equal(afterFit.totalPlaced, 20);
});

test('computeDuplicateQty doubles quantity cleanly and caps at maxQty', () => {
  assert.equal(
    computeDuplicateQty({ qtyMode: 'exact', currentQty: 10, placedCount: 10 }),
    20
  );
  assert.equal(
    computeDuplicateQty({ qtyMode: 'exact', currentQty: 1, placedCount: 1 }),
    2
  );
  assert.equal(
    computeDuplicateQty({ qtyMode: 'exact', currentQty: 250, placedCount: 50 }),
    400
  );
  assert.equal(
    computeDuplicateQty({ qtyMode: 'fill', currentQty: 10, placedCount: 12 }),
    24
  );
  assert.equal(
    computeDuplicateQty({ qtyMode: 'fill', currentQty: 10, placedCount: 0 }),
    20
  );
});

test('PNG files automatically disable crop marks unless manually overridden', () => {
  assert.equal(shouldAutoDisableCropMarks([]), false);
  assert.equal(shouldAutoDisableCropMarks(['png']), true);
  assert.equal(shouldAutoDisableCropMarks(['png', 'png']), true);
  assert.equal(shouldAutoDisableCropMarks(['jpeg']), false);
  assert.equal(shouldAutoDisableCropMarks(['pdf']), false);
  assert.equal(shouldAutoDisableCropMarks(['jpeg', 'png']), false);

  // Mixed sheet: JPG gets crop marks, PNG skips automatically when allowCropMarksOnPng is false
  assert.equal(
    shouldDrawCropMarksForItem({ cropMarks: true, fileType: 'jpeg', allowCropMarksOnPng: false }),
    true
  );
  assert.equal(
    shouldDrawCropMarksForItem({ cropMarks: true, fileType: 'pdf', allowCropMarksOnPng: false }),
    true
  );
  assert.equal(
    shouldDrawCropMarksForItem({ cropMarks: true, fileType: 'png', allowCropMarksOnPng: false }),
    false
  );
  // Manual override ON enables crop marks for PNG
  assert.equal(
    shouldDrawCropMarksForItem({ cropMarks: true, fileType: 'png', allowCropMarksOnPng: true }),
    true
  );
  // Global OFF disables for all types
  assert.equal(
    shouldDrawCropMarksForItem({ cropMarks: false, fileType: 'jpeg', allowCropMarksOnPng: true }),
    false
  );
});

test('calculateMultiSheetLayout automatically distributes 25 A4 files onto 13 A3+ (31x47 cm) sheets (2 per sheet)', () => {
  const files = Array.from({ length: 25 }, (_, i) => ({
    id: `a4_${i + 1}`,
    w: 21,
    h: 29.7,
    qtyMode: 'exact' as const,
    qty: 1,
  }));

  const result = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files,
  });

  assert.equal(result.totalSheets, 13);
  assert.equal(result.totalPlaced, 25);
  assert.equal(result.totalRequested, 25);
  assert.equal(result.unplacedCount, 0);
  assert.equal(result.maxPerSheet, 2);

  // Sheets 1..12 each have 2 A4 files in sequential order; Sheet 13 has 1 A4 file
  for (let s = 0; s < 12; s++) {
    assert.equal(result.sheets[s].items.length, 2, `Sheet ${s + 1} should contain 2 A4 files`);
    assert.equal(result.sheets[s].items[0].fileId, `a4_${s * 2 + 1}`);
    assert.equal(result.sheets[s].items[1].fileId, `a4_${s * 2 + 2}`);
  }
  assert.equal(result.sheets[12].items.length, 1);
  assert.equal(result.sheets[12].items[0].fileId, 'a4_25');

  // Verify bounds and zero overlap on every sheet
  for (const sheet of result.sheets) {
    for (let i = 0; i < sheet.items.length; i++) {
      const a = sheet.items[i];
      assert.ok(a.x >= -1e-4 && a.y >= -1e-4);
      assert.ok(a.x + a.w <= 31 + 1e-4);
      assert.ok(a.y + a.h <= 47 + 1e-4);
      for (let j = i + 1; j < sheet.items.length; j++) {
        const b = sheet.items[j];
        const overlap =
          a.x < b.x + b.w - 1e-4 &&
          a.x + a.w > b.x + 1e-4 &&
          a.y < b.y + b.h - 1e-4 &&
          a.y + a.h > b.y + 1e-4;
        assert.equal(overlap, false, 'Items on same sheet must never overlap');
      }
    }
  }

  // Oversize file must terminate cleanly without infinite loop
  const oversize = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files: [{ id: 'huge', w: 50, h: 50, qtyMode: 'exact', qty: 3 }],
  });
  assert.equal(oversize.totalSheets, 0);
  assert.equal(oversize.totalPlaced, 0);
  assert.equal(oversize.unplacedCount, 3);
});

test('computeDefaultBatchQty chooses 1 pcs for A4/large batches and 10 pcs for small 2-file sticker batches', () => {
  const twentyFiveA4 = Array.from({ length: 25 }, () => ({ w: 21, h: 29.7 }));
  assert.equal(
    computeDefaultBatchQty({
      newFiles: twentyFiveA4,
      mediaW: 31,
      mediaH: 47,
      margin: 0,
      existingCount: 0,
    }),
    1
  );

  // Even 2 A4 files should default to 1 pcs each so they fit 1 sheet (2/sheet)
  assert.equal(
    computeDefaultBatchQty({
      newFiles: [
        { w: 21, h: 29.7 },
        { w: 21, h: 29.7 },
      ],
      mediaW: 31,
      mediaH: 47,
      margin: 0,
      existingCount: 0,
    }),
    1
  );

  // 2 small sticker files (6x6 + 8x5) comfortably fit 10 each on 31x47 -> default 10
  assert.equal(
    computeDefaultBatchQty({
      newFiles: [
        { w: 6, h: 6 },
        { w: 8, h: 5 },
      ],
      mediaW: 31,
      mediaH: 47,
      margin: 0,
      existingCount: 0,
    }),
    10
  );
});

test('buildSeparatePDFsZipBytes turns 10 A4 files on 31x47 cm into 5 separate valid 1-page PDFs (2 designs each) in 1 ZIP', async () => {
  assert.equal(
    buildSheetFilename({ rawOutputName: 'ARUNIKA_Batch', sheetIndex: 0, totalSheets: 1, ext: 'pdf' }),
    'ARUNIKA_Batch.pdf'
  );
  assert.equal(
    buildSheetFilename({ rawOutputName: 'ARUNIKA_Batch', sheetIndex: 0, totalSheets: 5, ext: 'pdf' }),
    'ARUNIKA_Batch_Lembar01.pdf'
  );
  assert.equal(
    buildSheetFilename({ rawOutputName: 'ARUNIKA_Batch', sheetIndex: 4, totalSheets: 5, ext: 'png' }),
    'ARUNIKA_Batch_Lembar05.png'
  );

  const files = Array.from({ length: 10 }, (_, i) => ({
    id: `a4_${i + 1}`,
    w: 21,
    h: 29.7,
    qtyMode: 'exact' as const,
    qty: 1,
  }));

  const multi = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    files,
  });

  assert.equal(multi.totalSheets, 5);
  assert.equal(multi.maxPerSheet, 2);
  assert.equal(multi.totalPlaced, 10);
  for (const sheet of multi.sheets) {
    assert.equal(sheet.items.length, 2);
  }

  // Create 10 lightweight valid 1-page A4 PDFs with real vector content
  const filesById = new Map<string, { fileType: 'pdf'; originalBytes: Uint8Array }>();
  for (const f of files) {
    const doc = await PDFDocument.create();
    const page = doc.addPage([cmToPt(21), cmToPt(29.7)]);
    page.drawRectangle({ x: 10, y: 10, width: 100, height: 100 });
    const bytes = await doc.save();
    filesById.set(f.id, { fileType: 'pdf', originalBytes: bytes });
  }

  const { zipBytes, zipName, fileNames } = await buildSeparatePDFsZipBytes({
    filesById,
    sheets: multi.sheets,
    mediaW: 31,
    mediaH: 47,
    cropMarks: true,
    allowCropMarksOnPng: false,
    rawOutputName: 'Order_A4_10File',
  });

  assert.equal(zipName, 'Order_A4_10File_5File_PDF.zip');
  assert.deepEqual(fileNames, [
    'Order_A4_10File_Lembar01.pdf',
    'Order_A4_10File_Lembar02.pdf',
    'Order_A4_10File_Lembar03.pdf',
    'Order_A4_10File_Lembar04.pdf',
    'Order_A4_10File_Lembar05.pdf',
  ]);

  const zip = await JSZip.loadAsync(zipBytes);
  const entryKeys = Object.keys(zip.files).sort();
  assert.equal(entryKeys.length, 5);

  const expectedW = cmToPt(31);
  const expectedH = cmToPt(47);
  for (const name of fileNames) {
    const entry = zip.file(name);
    assert.ok(entry, `ZIP should contain ${name}`);
    const pdfBuf = await entry.async('uint8array');
    const loadedPdf = await PDFDocument.load(pdfBuf);
    assert.equal(loadedPdf.getPageCount(), 1, `${name} should be a 1-page sheet PDF`);
    const page = loadedPdf.getPage(0);
    assert.ok(Math.abs(page.getWidth() - expectedW) < 0.05);
    assert.ok(Math.abs(page.getHeight() - expectedH) < 0.05);
  }
});

test('targetPerSheet=6 automatically scales 1 A4 file into 6-up (2x3) and 12 A4 files into 2 sheets of 6 with consistent cut sizes', () => {
  // 1) Single A4 file (fill mode) -> 1 sheet with 6 scaled copies in optimal 2x3 grid
  const single6 = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0.5,
    gap: 0.2,
    mode: 'auto',
    autoCenter: true,
    targetPerSheet: 6,
    files: [{ id: 'f1', w: 21, h: 29.7, qtyMode: 'fill', qty: 10 }],
  });

  assert.equal(single6.totalSheets, 1);
  assert.equal(single6.totalPlaced, 6);
  assert.equal(single6.maxPerSheet, 6);
  assert.equal(single6.gridCols, 2);
  assert.equal(single6.gridRows, 3);

  const items6 = single6.sheets[0].items;
  assert.equal(items6.length, 6);
  for (let i = 0; i < items6.length; i++) {
    const a = items6[i];
    // Preserves A4 aspect ratio (21 / 29.7)
    assert.ok(Math.abs(a.activeW / a.activeH - 21 / 29.7) < 1e-4);
    assert.ok(a.x >= 0.5 - 1e-4 && a.y >= 0.5 - 1e-4);
    assert.ok(a.x + a.w <= 31 - 0.5 + 1e-4 && a.y + a.h <= 47 - 0.5 + 1e-4);
    for (let j = i + 1; j < items6.length; j++) {
      const b = items6[j];
      const overlaps =
        a.x < b.x + b.w + 0.2 - 1e-4 &&
        a.x + a.w + 0.2 > b.x + 1e-4 &&
        a.y < b.y + b.h + 0.2 - 1e-4 &&
        a.y + a.h + 0.2 > b.y + 1e-4;
      assert.equal(overlaps, false, `6-up items ${i} and ${j} must not overlap or violate gap`);
    }
  }

  // 2) 12 A4 files with targetPerSheet=6 -> exact 2 sheets (6 files each, sequential)
  const twelveA4 = Array.from({ length: 12 }, (_, i) => ({
    id: `doc_${i + 1}`,
    w: 21,
    h: 29.7,
    qtyMode: 'exact' as const,
    qty: 1,
  }));
  const batch12 = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    targetPerSheet: 6,
    files: twelveA4,
  });

  assert.equal(batch12.totalSheets, 2);
  assert.equal(batch12.totalPlaced, 12);
  assert.equal(batch12.unplacedCount, 0);
  assert.equal(batch12.maxPerSheet, 6);
  assert.equal(batch12.sheets[0].items.length, 6);
  assert.equal(batch12.sheets[1].items.length, 6);
  assert.equal(batch12.sheets[0].items[0].fileId, 'doc_1');
  assert.equal(batch12.sheets[0].items[5].fileId, 'doc_6');
  assert.equal(batch12.sheets[1].items[0].fileId, 'doc_7');
  assert.equal(batch12.sheets[1].items[5].fileId, 'doc_12');

  // 3) 10 A4 files with targetPerSheet=6 -> Sheet 1 (6) + Sheet 2 (4) with IDENTICAL item size & cut coords
  const batch10 = calculateMultiSheetLayout({
    mediaW: 31,
    mediaH: 47,
    margin: 0,
    gap: 0,
    mode: 'auto',
    autoCenter: true,
    targetPerSheet: 6,
    files: twelveA4.slice(0, 10),
  });
  assert.equal(batch10.totalSheets, 2);
  assert.equal(batch10.sheets[0].items.length, 6);
  assert.equal(batch10.sheets[1].items.length, 4);
  for (let k = 0; k < 4; k++) {
    const s1 = batch10.sheets[0].items[k];
    const s2 = batch10.sheets[1].items[k];
    assert.ok(Math.abs(s1.w - s2.w) < 1e-5 && Math.abs(s1.h - s2.h) < 1e-5);
    assert.ok(Math.abs(s1.x - s2.x) < 1e-5 && Math.abs(s1.y - s2.y) < 1e-5);
  }
});



