import { FileDown, ImageDown, LayoutGrid, Moon, Sun } from 'lucide-react';

interface AppHeaderProps {
  isDark: boolean;
  canExport: boolean;
  totalSheets: number;
  onToggleDark: () => void;
  onExportPDF: () => void;
  onExportPNG: () => void;
}

export function AppHeader({
  isDark,
  canExport,
  totalSheets,
  onToggleDark,
  onExportPDF,
  onExportPNG,
}: AppHeaderProps) {
  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 z-30 transition-colors">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4">
        {/* Brand Wordmark */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate whitespace-nowrap">
                AUTO LAYOUT CETAK PRO
              </h1>
              <span className="text-xs font-semibold text-brand-700 dark:text-blue-400 whitespace-nowrap shrink-0">
                by ARUNIKA
              </span>
            </div>
            <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
              Skala 1:1 &amp; Custom · PDF Vektor Lossless · PNG Transparan 300 DPI
            </p>
          </div>
        </div>

        {/* Right Controls: Dark Mode Toggle + Desktop Quick Export */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="dark-mode-toggle"
            aria-pressed={isDark}
            aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap (Studio Redup)'}
            onClick={onToggleDark}
            className="min-h-[40px] min-w-[40px] px-2.5 sm:px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="header-export-png-btn"
              disabled={!canExport}
              onClick={onExportPNG}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <ImageDown className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              {totalSheets > 1 ? `${totalSheets} File PNG (ZIP)` : 'PNG 300 DPI'}
            </button>
            <button
              type="button"
              data-testid="header-export-pdf-btn"
              disabled={!canExport}
              onClick={onExportPDF}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              {totalSheets > 1 ? `${totalSheets} File PDF (ZIP)` : 'PDF 1:1'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
