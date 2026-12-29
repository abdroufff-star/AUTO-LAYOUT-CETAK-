import { FileDown, Grid2X2, ImageDown, Square } from 'lucide-react';

interface ExportPanelProps {
  outputFileName: string;
  pngTransparent: boolean;
  canExport: boolean;
  totalSheets: number;
  activeSheetNumber: number;
  onOutputFileNameChange: (val: string) => void;
  onResetAutoName: () => void;
  onPngTransparentChange: (transparent: boolean) => void;
  onExportPDF: () => void;
  onExportPNG: () => void;
}

export function ExportPanel({
  outputFileName,
  pngTransparent,
  canExport,
  totalSheets,
  activeSheetNumber,
  onOutputFileNameChange,
  onResetAutoName,
  onPngTransparentChange,
  onExportPDF,
  onExportPNG,
}: ExportPanelProps) {
  return (
    <section className="space-y-4" aria-labelledby="section-export-heading">
      <h2 id="section-export-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        05. Ekspor Lossless &amp; Transparan
      </h2>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="outputFileName" className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Nama File Output
          </label>
          <button
            type="button"
            onClick={onResetAutoName}
            className="text-xs font-semibold text-brand-700 dark:text-blue-400 hover:underline py-1"
          >
            Reset Otomatis
          </button>
        </div>
        <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:border-brand-600 dark:focus-within:border-blue-500">
          <input
            id="outputFileName"
            type="text"
            value={outputFileName}
            placeholder="ARUNIKA_A3Plus_19pcs"
            onChange={(e) => onOutputFileNameChange(e.target.value)}
            className="w-full min-w-0 min-h-[44px] bg-transparent pl-3 pr-2 py-2 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          <span
            aria-hidden="true"
            className="pr-3 pl-2 text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 select-none whitespace-nowrap shrink-0 border-l border-slate-200 dark:border-slate-800"
          >
            .pdf / .png
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Background Ekspor PNG 300 DPI</p>
        <div
          role="group"
          aria-label="Pilihan latar belakang PNG"
          className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 gap-1"
        >
          <button
            type="button"
            aria-pressed={pngTransparent}
            onClick={() => onPngTransparentChange(true)}
            className={`min-h-[42px] py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              pngTransparent
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Grid2X2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Transparan (Alpha)
          </button>
          <button
            type="button"
            aria-pressed={!pngTransparent}
            onClick={() => onPngTransparentChange(false)}
            className={`min-h-[42px] py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              !pngTransparent
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Putih Solid
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {pngTransparent ? (
            <>
              Mode <strong className="text-slate-700 dark:text-slate-200">Transparan</strong> menjaga kanal alpha
              PNG/PDF untuk stiker die-cut dan DTF.
            </>
          ) : (
            <>
              Mode <strong className="text-slate-700 dark:text-slate-200">Putih Solid</strong> mengisi seluruh latar
              media dengan warna putih (#FFFFFF).
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 pt-1">
        <button
          type="button"
          data-testid="export-pdf-btn"
          disabled={!canExport}
          onClick={onExportPDF}
          className="w-full min-h-[48px] py-3 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          {totalSheets > 1
            ? `Unduh PDF Semua ${totalSheets} Lembar (1:1 Lossless)`
            : 'Unduh PDF Siap Cetak (1:1 Lossless)'}
        </button>
        <button
          type="button"
          data-testid="export-png-btn"
          disabled={!canExport}
          onClick={onExportPNG}
          className="w-full min-h-[48px] py-3 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:bg-slate-100 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <ImageDown className="w-4 h-4 text-brand-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
          {totalSheets > 1
            ? `Unduh PNG Lembar ${activeSheetNumber}/${totalSheets} (300 DPI)`
            : pngTransparent
              ? 'Unduh PNG 300 DPI (Transparan)'
              : 'Unduh PNG 300 DPI (Putih Solid)'}
        </button>
      </div>
    </section>
  );
}
