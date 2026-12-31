import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  BookmarkPlus,
  Check,
  CopyPlus,
  LayoutGrid,
  Layers,
  Link,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Unlink,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  MEDIA_PRESETS,
  type DesignFileEntry,
  type EffectiveDpiStatus,
  type LayoutMode,
  type QtyMode,
  type SavedMediaPreset,
  type SizeMode,
} from '../types/layout';
import { getFileAccentColor, getFileBadgeLetter } from '../utils/layoutEngine';
import { formatSavedPresetOptionLabel } from '../utils/mediaPresets';

interface SettingsPanelProps {
  entries: DesignFileEntry[];
  selectedEntryId: string | null;
  placedByFile: Record<string, number>;
  sheetIndicesByFile: Record<string, number[]>;
  totalSheets: number;
  activeDimensionsByFile: Record<string, { w: number; h: number }>;
  selectedEffectiveDpi: EffectiveDpiStatus | null;
  mediaPreset: string;
  savedPresets: SavedMediaPreset[];
  mediaW: string;
  mediaH: string;
  margin: string;
  gap: string;
  layoutMode: LayoutMode;
  cropMarks: boolean;
  allowCropMarksOnPng: boolean;
  autoCenter: boolean;
  targetPerSheet: number | null;
  gridCols?: number;
  gridRows?: number;
  targetSampleSize: { w: number; h: number } | null;
  onFilesSelected: (files: File[]) => void;
  onSelectEntry: (id: string) => void;
  onRemoveEntry: (id: string) => void;
  onClearAllEntries: () => void;
  onEntryQtyChange: (id: string, qty: number) => void;
  onSetAllQty: (qty: number) => void;
  onDuplicateEntryQty: (id: string) => void;
  onEntryQtyModeChange: (id: string, mode: QtyMode) => void;
  onAssumedDpiChange: (id: string, dpi: number) => void;
  onSizeModeChange: (id: string, mode: SizeMode) => void;
  onCustomWChange: (id: string, val: string) => void;
  onCustomHChange: (id: string, val: string) => void;
  onToggleLockRatio: (id: string) => void;
  onResetOriginalSize: (id: string) => void;
  onMediaPresetChange: (presetValue: string) => void;
  onSaveMediaPreset: (name: string) => boolean;
  onDeleteMediaPreset: (id: string) => void;
  onMediaWChange: (val: string) => void;
  onMediaHChange: (val: string) => void;
  onSwapOrientation: () => void;
  onMarginChange: (val: string) => void;
  onGapChange: (val: string) => void;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onCropMarksChange: (checked: boolean) => void;
  onAutoCenterChange: (checked: boolean) => void;
  onTargetPerSheetChange: (target: number | null) => void;
}

export function SettingsPanel({
  entries,
  selectedEntryId,
  placedByFile,
  sheetIndicesByFile,
  totalSheets,
  activeDimensionsByFile,
  selectedEffectiveDpi,
  mediaPreset,
  savedPresets,
  mediaW,
  mediaH,
  margin,
  gap,
  layoutMode,
  cropMarks,
  allowCropMarksOnPng,
  autoCenter,
  targetPerSheet,
  gridCols,
  gridRows,
  targetSampleSize,
  onFilesSelected,
  onSelectEntry,
  onRemoveEntry,
  onClearAllEntries,
  onEntryQtyChange,
  onSetAllQty,
  onDuplicateEntryQty,
  onEntryQtyModeChange,
  onAssumedDpiChange,
  onSizeModeChange,
  onCustomWChange,
  onCustomHChange,
  onToggleLockRatio,
  onResetOriginalSize,
  onMediaPresetChange,
  onSaveMediaPreset,
  onDeleteMediaPreset,
  onMediaWChange,
  onMediaHChange,
  onSwapOrientation,
  onMarginChange,
  onGapChange,
  onLayoutModeChange,
  onCropMarksChange,
  onAutoCenterChange,
  onTargetPerSheetChange,
}: SettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  const selectedEntry =
    entries.find((e) => e.id === selectedEntryId) ?? entries[0] ?? null;
  const selectedIndex = selectedEntry
    ? entries.findIndex((e) => e.id === selectedEntry.id)
    : -1;

  const parsedW = parseFloat(mediaW) || 31;
  const parsedH = parseFloat(mediaH) || 47;
  const parsedMargin = parseFloat(margin) || 0;
  const parsedGap = parseFloat(gap) || 0;
  const orientationLabel = parsedW > parsedH ? 'Landscape' : 'Portrait';

  const dpiColorClass =
    selectedEffectiveDpi?.tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : selectedEffectiveDpi?.tone === 'amber'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-rose-700 dark:text-rose-400';

  const handleConfirmSavePreset = () => {
    const ok = onSaveMediaPreset(newPresetName);
    if (ok) {
      setNewPresetName('');
      setIsSavingPreset(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. File Desain (Single & Campur Multi-File) */}
      <section className="space-y-3" aria-labelledby="section-file-heading">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id="section-file-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              01. File Desain
            </h2>
            {entries.length > 0 && (
              <span
                data-testid="file-count-badge"
                className="text-xs font-mono font-semibold text-brand-700 dark:text-blue-400"
              >
                {entries.length === 1
                  ? entries[0].file.fileType.toUpperCase()
                  : `${entries.length} File`}
              </span>
            )}
          </div>
          {entries.length > 1 && (
            <button
              type="button"
              onClick={onClearAllEntries}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline py-0.5 whitespace-nowrap"
            >
              Hapus Semua
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          data-testid="design-file-input"
          type="file"
          multiple
          accept="image/png,image/jpeg,application/pdf,.png,.jpg,.jpeg,.pdf"
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const chosen = e.target.files ? Array.from(e.target.files) : [];
            if (chosen.length > 0) {
              onFilesSelected(chosen);
              e.target.value = '';
            }
          }}
        />

        {entries.length === 0 ? (
          <button
            type="button"
            aria-label="Unggah satu atau banyak file desain PDF, PNG, atau JPG"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = Array.from(e.dataTransfer.files || []);
              if (dropped.length > 0) onFilesSelected(dropped);
            }}
            className={`w-full border-2 border-dashed rounded-xl p-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
              isDragging
                ? 'border-brand-600 bg-brand-50/50 dark:bg-blue-950/35'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-brand-500 dark:hover:border-blue-500 hover:bg-brand-50/20 dark:hover:bg-blue-950/25'
            }`}
          >
            <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400 mb-2">
              <UploadCloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-brand-700 dark:text-blue-400">
                Ketuk untuk unggah
              </span>{' '}
              atau seret banyak file ke sini
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              PDF · PNG · JPG — otomatis tersusun ke 1 atau banyak lembar media
            </p>
          </button>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = Array.from(e.dataTransfer.files || []);
              if (dropped.length > 0) onFilesSelected(dropped);
            }}
            className={`space-y-2.5 rounded-xl transition-colors ${
              isDragging ? 'ring-2 ring-brand-500 bg-brand-50/30 dark:bg-blue-950/25 p-1.5' : ''
            }`}
          >
            {entries.length > 1 && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Atur semua qty:
                </span>
                <div className="flex items-center gap-1">
                  {[1, 5, 10].map((presetQty) => (
                    <button
                      key={presetQty}
                      type="button"
                      data-testid={`batch-qty-${presetQty}-btn`}
                      onClick={() => onSetAllQty(presetQty)}
                      className="h-6 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-brand-50 dark:hover:bg-blue-950/50 hover:border-brand-400 dark:hover:border-blue-600 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {presetQty} pcs
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              data-testid="design-file-list"
              className={
                entries.length > 4
                  ? 'space-y-2 max-h-[380px] overflow-y-auto pr-1'
                  : 'space-y-2'
              }
            >
              {entries.map((entry, idx) => {
                const isSelected = selectedEntry?.id === entry.id;
                const letter = getFileBadgeLetter(idx);
                const accent = getFileAccentColor(idx);
                const placed = placedByFile[entry.id] ?? 0;
                const fileSheets = sheetIndicesByFile[entry.id] ?? [];
                const sheetLabel =
                  totalSheets > 1 && fileSheets.length > 0
                    ? fileSheets.length === 1
                      ? ` · Lembar ${fileSheets[0] + 1}`
                      : ` · Lembar ${fileSheets[0] + 1}–${fileSheets[fileSheets.length - 1] + 1}`
                    : '';
                const dims = activeDimensionsByFile[entry.id] ?? {
                  w: entry.file.origW,
                  h: entry.file.origH,
                };
                const isShort = entry.qtyMode === 'exact' && placed < entry.qty;

                return (
                  <div
                    key={entry.id}
                    data-testid={`design-entry-${idx}`}
                    className={`rounded-xl border p-2.5 space-y-2 transition-colors ${
                      isSelected
                        ? 'border-brand-500 dark:border-blue-500 bg-brand-50/40 dark:bg-blue-950/25'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {/* Header file: klik untuk pilih ukuran di bagian 02 */}
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectEntry(entry.id)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <div className="relative w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shrink-0 overflow-hidden">
                          <img
                            src={entry.file.thumbUrl}
                            alt={`Pratinjau ${entry.file.fileName}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                          {entries.length > 1 && (
                            <span
                              style={{ backgroundColor: accent }}
                              className="absolute top-0 left-0 px-1 py-0.25 text-[9px] font-mono font-bold text-white leading-tight rounded-br-md"
                            >
                              {letter}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate"
                            title={entry.file.fileName}
                          >
                            {entry.file.fileName}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                            {dims.w.toFixed(1)} × {dims.h.toFixed(1)} cm
                            {entry.sizeMode === 'custom' ? ' (Custom)' : ' (1:1)'}
                          </p>
                          <p
                            data-testid={`entry-status-${idx}`}
                            className={`text-[11px] font-mono tabular-nums font-semibold mt-0.5 truncate ${
                              isShort
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {entry.qtyMode === 'fill'
                              ? `${placed} pcs masuk · Auto Penuh${sheetLabel}`
                              : isShort
                                ? `${placed}/${entry.qty} masuk (${entry.qty - placed} belum muat)`
                                : `${placed}/${entry.qty} pcs masuk${sheetLabel}`}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid={`remove-entry-${idx}`}
                        onClick={() => onRemoveEntry(entry.id)}
                        aria-label={`Hapus file ${entry.file.fileName}`}
                        title={`Hapus ${entry.file.fileName}`}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Kontrol Jumlah (Qty / Duplikat ×2 / Isi Sisa) */}
                    <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
                      {entry.qtyMode === 'exact' ? (
                        <>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="flex items-center rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden shrink-0">
                              <button
                                type="button"
                                aria-label={`Kurangi jumlah ${entry.file.fileName}`}
                                onClick={() => onEntryQtyChange(entry.id, Math.max(1, entry.qty - 1))}
                                className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <input
                                data-testid={`qty-input-${idx}`}
                                type="number"
                                min="1"
                                max="400"
                                step="1"
                                inputMode="numeric"
                                aria-label={`Jumlah pcs ${entry.file.fileName}`}
                                value={entry.qty}
                                onChange={(e) => {
                                  const parsed = parseInt(e.target.value, 10);
                                  onEntryQtyChange(
                                    entry.id,
                                    Number.isNaN(parsed) ? 1 : Math.max(1, Math.min(400, parsed))
                                  );
                                }}
                                className="w-10 h-7 bg-transparent text-center text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                aria-label={`Tambah jumlah ${entry.file.fileName}`}
                                onClick={() => onEntryQtyChange(entry.id, Math.min(400, entry.qty + 1))}
                                className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                              pcs
                            </span>
                            <button
                              type="button"
                              data-testid={`qty-duplicate-btn-${idx}`}
                              disabled={entry.qty >= 400}
                              onClick={() => onDuplicateEntryQty(entry.id)}
                              aria-label={`Duplikat jumlah ${entry.file.fileName} (×2)`}
                              title="Duplikat cepat jumlah pcs (×2)"
                              className="h-7 px-2 rounded-md border border-brand-200 dark:border-blue-800/80 bg-brand-50/70 dark:bg-blue-950/50 hover:bg-brand-100 dark:hover:bg-blue-900/60 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono font-semibold text-brand-700 dark:text-blue-300 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                            >
                              <CopyPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ×2
                            </button>
                          </div>
                          <button
                            type="button"
                            data-testid={`qty-fill-btn-${idx}`}
                            onClick={() => onEntryQtyModeChange(entry.id, 'fill')}
                            className="px-2 py-1 rounded-md text-[11px] font-semibold text-brand-700 dark:text-blue-400 hover:bg-brand-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap shrink-0"
                          >
                            {entries.length > 1 ? 'Isi Sisa' : 'Penuhi Lembar'}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 dark:text-blue-300 min-w-0 truncate">
                            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {entries.length > 1 ? 'Isi Sisa Lembar' : 'Penuhi 1 Lembar'}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              data-testid={`qty-duplicate-btn-${idx}`}
                              onClick={() => onDuplicateEntryQty(entry.id)}
                              aria-label={`Duplikat jumlah ${entry.file.fileName} (×2)`}
                              title="Duplikat cepat jumlah pcs (×2)"
                              className="h-7 px-2 rounded-md border border-brand-200 dark:border-blue-800/80 bg-brand-50/70 dark:bg-blue-950/50 hover:bg-brand-100 dark:hover:bg-blue-900/60 text-[11px] font-mono font-semibold text-brand-700 dark:text-blue-300 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <CopyPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ×2
                            </button>
                            <button
                              type="button"
                              data-testid={`qty-exact-btn-${idx}`}
                              onClick={() => onEntryQtyModeChange(entry.id, 'exact')}
                              className="h-7 px-2 rounded-md text-[11px] font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                            >
                              Atur Jumlah
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="add-more-files-btn"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 hover:border-brand-500 dark:hover:border-blue-500 hover:bg-brand-50/30 dark:hover:bg-blue-950/25 text-xs font-semibold text-brand-700 dark:text-blue-400 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              Tambah File Lain (Auto Multi-Lembar / Campur)
            </button>
          </div>
        )}

        {selectedEntry?.file.missingDpi && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <label htmlFor="fallbackDpiSelect" className="text-xs font-medium text-amber-900 dark:text-amber-200 leading-snug">
                Metadata DPI tidak ditemukan untuk <strong>{selectedEntry.file.fileName}</strong>.
                Pilih <strong>Asumsi DPI Asli</strong>:
              </label>
            </div>
            <select
              id="fallbackDpiSelect"
              value={selectedEntry.assumedDpi}
              onChange={(e) => onAssumedDpiChange(selectedEntry.id, Number(e.target.value))}
              className="w-full min-h-[44px] rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 focus:border-amber-600 focus:outline-none"
            >
              <option value={300}>300 DPI (Standar Cetak)</option>
              <option value={150}>150 DPI (Menengah)</option>
              <option value={96}>96 DPI (Layar Windows)</option>
              <option value={72}>72 DPI (Web / Desain Lama)</option>
            </select>
          </div>
        )}
      </section>

      <hr className="border-slate-200/80 dark:border-slate-800" />

      {/* 2. Ukuran Cetak File (Untuk File Terpilih) */}
      <section className="space-y-3" aria-labelledby="section-size-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-size-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            02. Ukuran Cetak File
          </h2>
          {selectedEffectiveDpi && (
            <span
              data-testid="effective-dpi-label"
              className={`text-xs font-mono tabular-nums font-semibold ${dpiColorClass}`}
            >
              {selectedEffectiveDpi.label}
            </span>
          )}
        </div>

        {entries.length > 1 && selectedEntry && selectedIndex >= 0 && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span
              style={{ backgroundColor: getFileAccentColor(selectedIndex) }}
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-white shrink-0"
            >
              File {getFileBadgeLetter(selectedIndex)}
            </span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {selectedEntry.file.fileName}
            </span>
          </div>
        )}

        <div
          role="group"
          aria-label="Mode ukuran cetak file"
          className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 gap-1"
        >
          <button
            type="button"
            disabled={!selectedEntry}
            aria-pressed={(selectedEntry?.sizeMode ?? 'original') === 'original'}
            onClick={() => selectedEntry && onSizeModeChange(selectedEntry.id, 'original')}
            className={`min-h-[40px] py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
              (selectedEntry?.sizeMode ?? 'original') === 'original'
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Ikut Ukuran Asli (1:1)
          </button>
          <button
            type="button"
            disabled={!selectedEntry}
            aria-pressed={selectedEntry?.sizeMode === 'custom'}
            onClick={() => selectedEntry && onSizeModeChange(selectedEntry.id, 'custom')}
            className={`min-h-[40px] py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
              selectedEntry?.sizeMode === 'custom'
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Ukuran Custom (cm)
          </button>
        </div>

        {targetPerSheet !== null ? (
          <div
            data-testid="size-target-override-banner"
            className="p-3 rounded-lg bg-brand-50/70 dark:bg-blue-950/35 border border-brand-200 dark:border-blue-800/70 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-brand-800 dark:text-blue-200">
                Auto Skala: Target {targetPerSheet} pcs / lembar
              </p>
              <p className="text-[11px] font-mono tabular-nums text-brand-700/80 dark:text-blue-300/80 mt-0.5 truncate">
                {targetSampleSize && gridCols && gridRows
                  ? `Grid ${gridCols}×${gridRows} · ${targetSampleSize.w.toFixed(1)} × ${targetSampleSize.h.toFixed(1)} cm/pcs`
                  : 'Ukuran file otomatis menyesuaikan grid lembar'}
              </p>
            </div>
            <button
              type="button"
              data-testid="reset-target-1to1-btn"
              onClick={() => onTargetPerSheetChange(null)}
              className="h-7 px-2.5 rounded-md border border-brand-300 dark:border-blue-700 bg-white dark:bg-slate-900 hover:bg-brand-50 dark:hover:bg-blue-950/60 text-[11px] font-semibold text-brand-700 dark:text-blue-300 whitespace-nowrap shrink-0 transition-colors"
            >
              Ke 1:1
            </button>
          </div>
        ) : (selectedEntry?.sizeMode ?? 'original') === 'original' ? (
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-mono tabular-nums font-semibold text-emerald-900 dark:text-emerald-200 truncate">
              {selectedEntry
                ? `${selectedEntry.file.origW.toFixed(2)} × ${selectedEntry.file.origH.toFixed(2)} cm — Terkunci 1:1`
                : 'Belum ada file dimuat'}
            </span>
          </div>
        ) : (
          selectedEntry && (
            <div className="space-y-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="customItemW" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Lebar File (cm)
                  </label>
                  <input
                    id="customItemW"
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={selectedEntry.customWInput}
                    onChange={(e) => onCustomWChange(selectedEntry.id, e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="customItemH" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Tinggi File (cm)
                  </label>
                  <input
                    id="customItemH"
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={selectedEntry.customHInput}
                    onChange={(e) => onCustomHChange(selectedEntry.id, e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-pressed={selectedEntry.lockRatio}
                  onClick={() => onToggleLockRatio(selectedEntry.id)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    selectedEntry.lockRatio
                      ? 'bg-brand-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-300 border-brand-200 dark:border-blue-800'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {selectedEntry.lockRatio ? (
                    <Link className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {selectedEntry.lockRatio ? 'Kunci Rasio: Aktif' : 'Kunci Rasio: Bebas'}
                </button>
                <button
                  type="button"
                  onClick={() => onResetOriginalSize(selectedEntry.id)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Asli
                </button>
              </div>
            </div>
          )
        )}
      </section>

      <hr className="border-slate-200/80 dark:border-slate-800" />

      {/* 3. Media & Tata Letak */}
      <section className="space-y-3" aria-labelledby="section-media-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-media-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            03. Media &amp; Tata Letak
          </h2>
          <button
            type="button"
            onClick={onSwapOrientation}
            aria-label={`Tukar orientasi media, saat ini ${orientationLabel}`}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            {orientationLabel}
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="mediaPreset" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Preset Media
            </label>
            <button
              type="button"
              data-testid="open-save-preset-btn"
              onClick={() => setIsSavingPreset((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-blue-400 hover:underline py-0.5 whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {isSavingPreset ? 'Tutup Form' : 'Simpan Preset'}
            </button>
          </div>

          <select
            id="mediaPreset"
            value={mediaPreset}
            onChange={(e) => onMediaPresetChange(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
          >
            <optgroup label="Preset Bawaan">
              {MEDIA_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </optgroup>
            {savedPresets.length > 0 && (
              <optgroup label="Preset Tersimpan">
                {savedPresets.map((preset) => (
                  <option key={preset.id} value={`saved:${preset.id}`}>
                    {formatSavedPresetOptionLabel(preset)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          {isSavingPreset && (
            <div
              data-testid="save-preset-form"
              className="p-3 rounded-xl border border-brand-200 dark:border-blue-800/70 bg-brand-50/50 dark:bg-blue-950/30 space-y-2.5"
            >
              <div className="space-y-1">
                <label
                  htmlFor="newPresetName"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Simpan Konfigurasi Media Saat Ini
                </label>
                <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {parsedW} × {parsedH} cm · Margin {parsedMargin} cm · Gap {parsedGap} cm
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="newPresetName"
                  data-testid="preset-name-input"
                  type="text"
                  maxLength={40}
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmSavePreset();
                    } else if (e.key === 'Escape') {
                      setIsSavingPreset(false);
                    }
                  }}
                  placeholder="Contoh: DTF 58 cm / Vinyl 32×48"
                  className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="confirm-save-preset-btn"
                  disabled={!newPresetName.trim()}
                  onClick={handleConfirmSavePreset}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Simpan
                </button>
                <button
                  type="button"
                  aria-label="Batal simpan preset"
                  onClick={() => {
                    setIsSavingPreset(false);
                    setNewPresetName('');
                  }}
                  className="min-h-[40px] min-w-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {savedPresets.length > 0 && (
            <div data-testid="saved-presets-list" className="space-y-1.5 pt-0.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Preset Tersimpan ({savedPresets.length})
              </p>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                {savedPresets.map((preset) => {
                  const isActive = mediaPreset === `saved:${preset.id}`;
                  return (
                    <div
                      key={preset.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                        isActive
                          ? 'border-brand-500 dark:border-blue-600 bg-brand-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onMediaPresetChange(`saved:${preset.id}`)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left py-0.5"
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive
                              ? 'text-brand-600 dark:text-blue-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-semibold truncate ${
                              isActive
                                ? 'text-brand-700 dark:text-blue-300'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {preset.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                            {preset.width} × {preset.height} cm
                            {preset.margin > 0 || preset.gap > 0
                              ? ` · M:${preset.margin} G:${preset.gap}`
                              : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        data-testid={`delete-preset-${preset.id}`}
                        aria-label={`Hapus preset ${preset.name}`}
                        title={`Hapus preset ${preset.name}`}
                        onClick={() => onDeleteMediaPreset(preset.id)}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="mediaWidth" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Lebar Media (cm)
            </label>
            <input
              id="mediaWidth"
              type="number"
              step="0.1"
              min="1"
              value={mediaW}
              onChange={(e) => onMediaWChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="mediaHeight" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Tinggi Media (cm)
            </label>
            <input
              id="mediaHeight"
              type="number"
              step="0.1"
              min="1"
              value={mediaH}
              onChange={(e) => onMediaHChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="mediaMargin" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Margin Tepi (cm)
            </label>
            <input
              id="mediaMargin"
              type="number"
              step="0.1"
              min="0"
              value={margin}
              onChange={(e) => onMarginChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="itemGap" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Jarak / Gap (cm)
            </label>
            <input
              id="itemGap"
              type="number"
              step="0.1"
              min="0"
              value={gap}
              onChange={(e) => onGapChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Target Isi per Lembar (Otomatis Skala Grid N-Up) */}
        <div
          data-testid="target-per-sheet-card"
          className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
            targetPerSheet !== null
              ? 'border-brand-300 dark:border-blue-700 bg-brand-50/45 dark:bg-blue-950/30'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <LayoutGrid
                className={`w-3.5 h-3.5 shrink-0 ${
                  targetPerSheet !== null
                    ? 'text-brand-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                Target Isi / Lembar
              </span>
            </div>
            <span className="text-[11px] font-mono font-semibold text-brand-700 dark:text-blue-400 whitespace-nowrap">
              {targetPerSheet !== null ? `Isi ${targetPerSheet} / Lembar` : 'Auto 1:1'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Pilih jumlah isi otomatis per lembar"
            className="grid grid-cols-7 gap-1"
          >
            <button
              type="button"
              data-testid="target-per-sheet-auto"
              aria-pressed={targetPerSheet === null}
              onClick={() => onTargetPerSheetChange(null)}
              className={`min-h-[34px] rounded-md text-[11px] font-semibold border transition-colors ${
                targetPerSheet === null
                  ? 'bg-brand-600 border-brand-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Auto
            </button>
            {[2, 4, 6, 8, 9, 12].map((count) => {
              const active = targetPerSheet === count;
              return (
                <button
                  key={count}
                  type="button"
                  data-testid={`target-per-sheet-${count}`}
                  aria-pressed={active}
                  onClick={() => onTargetPerSheetChange(count)}
                  className={`min-h-[34px] rounded-md text-xs font-mono font-semibold border transition-colors ${
                    active
                      ? 'bg-brand-600 border-brand-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="targetPerSheetInput"
              className="text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              Jumlah bebas:
            </label>
            <input
              id="targetPerSheetInput"
              data-testid="target-per-sheet-input"
              type="number"
              min="1"
              max="100"
              step="1"
              inputMode="numeric"
              placeholder="Misal: 6"
              value={targetPerSheet ?? ''}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  onTargetPerSheetChange(null);
                  return;
                }
                const parsed = parseInt(raw, 10);
                if (!Number.isNaN(parsed) && parsed >= 1) {
                  onTargetPerSheetChange(Math.min(100, parsed));
                }
              }}
              className="w-24 min-h-[34px] rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
            <span className="text-[11px] text-slate-500 dark:text-slate-400">pcs / lembar</span>
          </div>

          {targetPerSheet !== null ? (
            <p
              data-testid="target-grid-summary"
              className="text-[11px] font-mono tabular-nums text-brand-800 dark:text-blue-200 leading-snug"
            >
              {gridCols && gridRows && targetSampleSize
                ? `Grid otomatis ${gridCols}×${gridRows} · skala ${targetSampleSize.w.toFixed(1)} × ${targetSampleSize.h.toFixed(1)} cm/pcs`
                : `Otomatis atur grid & skala agar 1 lembar muat ${targetPerSheet} pcs.`}
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              Pilih angka (misal <strong>6</strong>) agar file otomatis diskalakan pas jadi 6 pcs per lembar.
            </p>
          )}
        </div>

        <fieldset className="space-y-2 pt-1">
          <legend className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Orientasi Penataan</legend>
          <label className="flex items-center gap-3 min-h-[44px] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 has-[:checked]:border-brand-600 dark:has-[:checked]:border-blue-500 has-[:checked]:bg-brand-50/40 dark:has-[:checked]:bg-blue-950/35 transition-colors">
            <input
              type="radio"
              name="layoutMode"
              value="auto"
              checked={layoutMode === 'auto'}
              onChange={() => onLayoutModeChange('auto')}
              className="w-4 h-4 accent-brand-600"
            />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Auto Maksimal (Kombinasi 0° &amp; 90°)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Otomatis cari kapasitas terbanyak</p>
            </div>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 min-h-[44px] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 has-[:checked]:border-brand-600 dark:has-[:checked]:border-blue-500 has-[:checked]:bg-brand-50/40 dark:has-[:checked]:bg-blue-950/35 transition-colors">
              <input
                type="radio"
                name="layoutMode"
                value="normal"
                checked={layoutMode === 'normal'}
                onChange={() => onLayoutModeChange('normal')}
                className="w-4 h-4 accent-brand-600"
              />
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Semua 0°</span>
            </label>
            <label className="flex items-center gap-2 min-h-[44px] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 has-[:checked]:border-brand-600 dark:has-[:checked]:border-blue-500 has-[:checked]:bg-brand-50/40 dark:has-[:checked]:bg-blue-950/35 transition-colors">
              <input
                type="radio"
                name="layoutMode"
                value="rotated"
                checked={layoutMode === 'rotated'}
                onChange={() => onLayoutModeChange('rotated')}
                className="w-4 h-4 accent-brand-600"
              />
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Semua 90°</span>
            </label>
          </div>
        </fieldset>

        <div className="space-y-1 pt-1">
          <div className="space-y-1">
            <label className="flex items-center justify-between min-h-[44px] cursor-pointer px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Tanda Potong (Crop Marks 0.15 mm)
              </span>
              <input
                data-testid="settings-cropmarks-checkbox"
                type="checkbox"
                checked={cropMarks}
                onChange={(e) => onCropMarksChange(e.target.checked)}
                className="w-5 h-5 rounded accent-brand-600 border-slate-300 dark:border-slate-700"
              />
            </label>
            {entries.some((e) => e.file.fileType === 'png') && !allowCropMarksOnPng && (
              <p
                data-testid="png-nocrop-note"
                className="px-2.5 text-[11px] text-slate-500 dark:text-slate-400"
              >
                File PNG otomatis tanpa tanda potong.
              </p>
            )}
          </div>
          <label className="flex items-center justify-between min-h-[44px] cursor-pointer px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tengahkan Susunan (Auto-Center)
            </span>
            <input
              type="checkbox"
              checked={autoCenter}
              onChange={(e) => onAutoCenterChange(e.target.checked)}
              className="w-5 h-5 rounded accent-brand-600 border-slate-300 dark:border-slate-700"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
