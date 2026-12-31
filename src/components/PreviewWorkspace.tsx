import { useEffect, useRef } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Layers,
  Maximize2,
  Scissors,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PlacedLayoutItem, SheetLayout } from '../types/layout';
import { createCheckerboardPattern, renderItemsToContext } from '../utils/fileProcessor';

interface PreviewWorkspaceProps {
  visible: boolean;
  isDark: boolean;
  fileCount: number;
  sourcesByFileId: Map<string, HTMLCanvasElement>;
  fileTypesByFileId: Map<string, 'pdf' | 'png' | 'jpeg'>;
  sheets: SheetLayout[];
  activeSheetIndex: number;
  totalPlacedAllSheets: number;
  maxPerSheet: number;
  items: PlacedLayoutItem[];
  mediaW: number;
  mediaH: number;
  margin: number;
  activeFileSummary: {
    title: string;
    subtitle: string;
  };
  unplacedCount: number;
  totalRequested: number;
  pngTransparent: boolean;
  cropMarks: boolean;
  allowCropMarksOnPng: boolean;
  zoom: number;
  targetPerSheet: number | null;
  gridCols?: number;
  gridRows?: number;
  stats: {
    count: number;
    breakdown: string;
    efficiency: number;
    outPxW: number;
    outPxH: number;
  };
  onSelectSheet: (sheetIdx: number) => void;
  onFitToOneSheet: () => void;
  onToggleTransparent: () => void;
  onToggleCropMarks: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

export function PreviewWorkspace({
  visible,
  isDark,
  fileCount,
  sourcesByFileId,
  fileTypesByFileId,
  sheets,
  activeSheetIndex,
  totalPlacedAllSheets,
  maxPerSheet,
  items,
  mediaW,
  mediaH,
  margin,
  activeFileSummary,
  unplacedCount,
  totalRequested,
  pngTransparent,
  cropMarks,
  allowCropMarksOnPng,
  zoom,
  targetPerSheet,
  gridCols,
  gridRows,
  stats,
  onSelectSheet,
  onFitToOneSheet,
  onToggleTransparent,
  onToggleCropMarks,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: PreviewWorkspaceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      if (container.clientWidth === 0 || container.clientHeight === 0) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const padTop = 34;
      const padLeft = 42;
      const padRight = 22;
      const padBottom = 22;
      const availW = Math.max(220, container.clientWidth - 36);
      const availH = Math.max(260, container.clientHeight - 36);

      const baseScale = Math.min(
        (availW - padLeft - padRight) / mediaW,
        (availH - padTop - padBottom) / mediaH
      );
      const scale = Math.max(0.5, baseScale * zoom);

      const paperW = mediaW * scale;
      const paperH = mediaH * scale;
      const totalW = paperW + padLeft + padRight;
      const totalH = paperH + padTop + padBottom;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(totalW * dpr);
      canvas.height = Math.round(totalH * dpr);
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      // Media sheet background & elevation
      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = isDark ? 24 : 20;
      ctx.shadowOffsetY = 6;
      const fill = pngTransparent ? createCheckerboardPattern(ctx) : '#ffffff';
      ctx.fillStyle = fill || '#ffffff';
      ctx.fillRect(padLeft, padTop, paperW, paperH);
      ctx.restore();

      ctx.strokeStyle = isDark ? '#475569' : '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, paperW, paperH);

      // Top & left cm dimension rulers
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${mediaW} cm`, padLeft + paperW / 2, padTop - 8);

      ctx.save();
      ctx.translate(padLeft - 12, padTop + paperH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${mediaH} cm`, 0, 0);
      ctx.restore();

      // Margin boundary
      if (margin > 0) {
        ctx.save();
        ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(
          padLeft + margin * scale,
          padTop + margin * scale,
          Math.max(0, mediaW - 2 * margin) * scale,
          Math.max(0, mediaH - 2 * margin) * scale
        );
        ctx.restore();
      }

      if (fileCount === 0) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Belum ada file dimuat', padLeft + paperW / 2, padTop + paperH / 2 - 10);
        ctx.fillStyle = '#64748b';
        ctx.font = '400 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          'Unggah satu atau banyak file PDF, PNG, atau JPG ke lembar ini',
          padLeft + paperW / 2,
          padTop + paperH / 2 + 12
        );
        return;
      }

      renderItemsToContext({
        ctx,
        sourcesByFileId,
        fileTypesByFileId,
        items,
        originX: padLeft,
        originY: padTop,
        pxPerCm: scale,
        cropMarks,
        allowCropMarksOnPng,
        isHighRes: false,
        showFileBadges: fileCount > 1,
      });
    };

    const rafId = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(draw);
    });
    observer.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [
    visible,
    isDark,
    fileCount,
    sourcesByFileId,
    fileTypesByFileId,
    items,
    mediaW,
    mediaH,
    margin,
    pngTransparent,
    cropMarks,
    allowCropMarksOnPng,
    zoom,
  ]);

  const totalSheets = sheets.length;
  const isOversize = fileCount > 0 && totalPlacedAllSheets === 0;
  const hasPartialOverflow = fileCount > 0 && totalPlacedAllSheets > 0 && unplacedCount > 0;

  return (
    <section
      aria-label="Pratinjau tata letak cetak"
      className={`${visible ? 'flex' : 'hidden'} lg:flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden`}
    >
      {/* Bar Ringkasan Statistik */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 shrink-0 space-y-2.5 transition-colors">
        <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-slate-200/80 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/60 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-brand-50/60 dark:bg-blue-950/35">
            <p className="text-xs font-medium text-brand-700 dark:text-blue-300">
              {totalSheets > 1 ? 'Total Masuk (Semua Lembar)' : 'Total Muat'}
            </p>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span
                data-testid="stat-total"
                className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-brand-700 dark:text-blue-300"
              >
                {totalPlacedAllSheets}
              </span>
              <span className="text-xs font-semibold text-brand-600 dark:text-blue-400">pcs</span>
            </div>
            <p data-testid="stat-breakdown" className="text-xs text-brand-700/80 dark:text-blue-300/80 truncate">
              {totalSheets > 1
                ? `${totalSheets} lembar · ${
                    targetPerSheet && gridCols && gridRows
                      ? `Grid ${gridCols}×${gridRows} (${maxPerSheet}/lembar)`
                      : `maks ${maxPerSheet} pcs/lembar`
                  }`
                : targetPerSheet && gridCols && gridRows && totalPlacedAllSheets > 0
                  ? `Grid ${gridCols}×${gridRows} · Auto ${targetPerSheet}/lembar`
                  : stats.breakdown}
            </p>
          </div>

          <div className="px-3.5 py-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {totalSheets > 1 ? `Efisiensi Lembar ${activeSheetIndex + 1}` : 'Efisiensi Area'}
            </p>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span
                data-testid="stat-efficiency"
                className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100"
              >
                {stats.efficiency.toFixed(1)}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">%</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {totalSheets > 1 ? `Isi ${items.length} pcs di lembar ini` : 'Terpakai di media'}
            </p>
          </div>

          <div className="hidden xl:block px-3.5 py-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ukuran Media</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {mediaW} × {mediaH} cm
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {stats.outPxW} × {stats.outPxH} px @ 300 DPI
            </p>
          </div>

          <div className="hidden xl:block px-3.5 py-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {totalSheets > 1
                ? 'Total Lembar Media'
                : fileCount > 1
                  ? 'File di Lembar'
                  : 'Ukuran File Aktif'}
            </p>
            <p
              data-testid="stat-sheets"
              className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 truncate"
            >
              {activeFileSummary.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {activeFileSummary.subtitle}
            </p>
          </div>
        </div>

        {/* Multi-Sheet Imposition Bar */}
        {totalSheets > 1 && (
          <div
            data-testid="multisheet-bar"
            className="p-2.5 rounded-xl bg-brand-50/70 dark:bg-blue-950/35 border border-brand-200/80 dark:border-blue-800/70 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-brand-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-snug">
                Otomatis jadi{' '}
                <strong className="font-mono text-brand-700 dark:text-blue-300">
                  {totalSheets} file lembar
                </strong>{' '}
                ({totalPlacedAllSheets} pcs masuk semua · isi {maxPerSheet}/lembar)
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <div
                role="group"
                aria-label="Navigasi lembar media"
                className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <button
                  type="button"
                  data-testid="sheet-prev-btn"
                  disabled={activeSheetIndex <= 0}
                  onClick={() => onSelectSheet(Math.max(0, activeSheetIndex - 1))}
                  aria-label="Lembar sebelumnya"
                  className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <select
                  data-testid="sheet-select"
                  aria-label="Pilih lembar media"
                  value={activeSheetIndex}
                  onChange={(e) => onSelectSheet(Number(e.target.value))}
                  className="h-8 px-2 bg-transparent text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none border-x border-slate-200 dark:border-slate-700"
                >
                  {sheets.map((s) => (
                    <option
                      key={s.sheetIndex}
                      value={s.sheetIndex}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      Lembar {s.sheetIndex + 1}/{totalSheets} ({s.items.length} pcs)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="sheet-next-btn"
                  disabled={activeSheetIndex >= totalSheets - 1}
                  onClick={() => onSelectSheet(Math.min(totalSheets - 1, activeSheetIndex + 1))}
                  aria-label="Lembar berikutnya"
                  className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {targetPerSheet === null && totalPlacedAllSheets <= 80 && (
                <button
                  type="button"
                  data-testid="fit-one-sheet-btn"
                  onClick={onFitToOneSheet}
                  className="h-8 px-2.5 rounded-lg border border-brand-300 dark:border-blue-700 bg-white dark:bg-slate-900 hover:bg-brand-50 dark:hover:bg-blue-950/60 text-brand-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Perkecil ke 1 Lembar
                </button>
              )}
            </div>
          </div>
        )}

        {isOversize && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-rose-800 dark:text-rose-200 leading-snug">
                <strong>Ukuran file melebihi media.</strong> Perbesar media, kurangi margin, atau
                sesuaikan ukuran file.
              </p>
            </div>
            {totalRequested > 0 && (
              <button
                type="button"
                data-testid="fit-one-sheet-btn"
                onClick={onFitToOneSheet}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                Sesuaikan ke 1 Lembar
              </button>
            )}
          </div>
        )}

        {hasPartialOverflow && (
          <div
            role="alert"
            data-testid="overflow-alert"
            className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-snug">
                <strong>{unplacedCount} dari {totalRequested} pcs</strong> ukurannya melebihi media
                sehingga belum bisa masuk lembar.
              </p>
            </div>
            <button
              type="button"
              data-testid="fit-one-sheet-btn"
              onClick={onFitToOneSheet}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              Sesuaikan Skala ke 1 Lembar
            </button>
          </div>
        )}
      </div>

      {/* Toolbar Pratinjau */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2 flex items-center justify-between gap-2 shrink-0 transition-colors">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            aria-pressed={pngTransparent}
            onClick={onToggleTransparent}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              pngTransparent
                ? 'bg-brand-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-300 border-brand-200 dark:border-blue-800'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Grid2X2 className="w-3.5 h-3.5" aria-hidden="true" />
            Transparan
          </button>
          <button
            type="button"
            data-testid="toolbar-cropmarks-btn"
            aria-pressed={cropMarks}
            onClick={onToggleCropMarks}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              cropMarks
                ? 'bg-brand-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-300 border-brand-200 dark:border-blue-800'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            Crop Marks
          </button>
        </div>

        <div
          role="group"
          aria-label="Kontrol zoom pratinjau"
          className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
        >
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Perkecil kanvas"
            title="Perkecil"
            className="w-8 h-8 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onZoomReset}
            aria-label={`Reset zoom ke 100%, saat ini ${Math.round(zoom * 100)}%`}
            title="Pas Layar"
            className="px-2 h-8 rounded-md hover:bg-white dark:hover:bg-slate-700 text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200 transition-colors min-w-[52px]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Perbesar kanvas"
            title="Perbesar"
            className="w-8 h-8 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Area Kanvas */}
      <div
        ref={containerRef}
        className="flex-1 workspace-bg overflow-auto relative flex p-4 sm:p-6"
      >
        <canvas
          ref={canvasRef}
          data-testid="preview-canvas"
          data-item-count={stats.count}
          data-bg-mode={pngTransparent ? 'transparent' : 'white'}
          className="block m-auto shrink-0"
        />
      </div>
    </section>
  );
}
