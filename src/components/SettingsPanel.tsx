import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  BookmarkPlus,
  Check,
  Link,
  Lock,
  RotateCcw,
  Trash2,
  Unlink,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  MEDIA_PRESETS,
  type EffectiveDpiStatus,
  type LayoutMode,
  type LoadedDesignFile,
  type SavedMediaPreset,
  type SizeMode,
} from '../types/layout';
import { formatSavedPresetOptionLabel } from '../utils/mediaPresets';

interface SettingsPanelProps {
  file: LoadedDesignFile | null;
  assumedDpi: number;
  sizeMode: SizeMode;
  customW: string;
  customH: string;
  lockRatio: boolean;
  effectiveDpi: EffectiveDpiStatus | null;
  mediaPreset: string;
  savedPresets: SavedMediaPreset[];
  mediaW: string;
  mediaH: string;
  margin: string;
  gap: string;
  layoutMode: LayoutMode;
  cropMarks: boolean;
  autoCenter: boolean;
  onFileSelected: (file: File) => void;
  onRemoveFile: () => void;
  onAssumedDpiChange: (dpi: number) => void;
  onSizeModeChange: (mode: SizeMode) => void;
  onCustomWChange: (val: string) => void;
  onCustomHChange: (val: string) => void;
  onToggleLockRatio: () => void;
  onResetOriginalSize: () => void;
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
}

export function SettingsPanel({
  file,
  assumedDpi,
  sizeMode,
  customW,
  customH,
  lockRatio,
  effectiveDpi,
  mediaPreset,
  savedPresets,
  mediaW,
  mediaH,
  margin,
  gap,
  layoutMode,
  cropMarks,
  autoCenter,
  onFileSelected,
  onRemoveFile,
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
}: SettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  const parsedW = parseFloat(mediaW) || 31;
  const parsedH = parseFloat(mediaH) || 47;
  const parsedMargin = parseFloat(margin) || 0;
  const parsedGap = parseFloat(gap) || 0;
  const orientationLabel = parsedW > parsedH ? 'Landscape' : 'Portrait';

  const dpiColorClass =
    effectiveDpi?.tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : effectiveDpi?.tone === 'amber'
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
      {/* 1. File Desain */}
      <section className="space-y-3" aria-labelledby="section-file-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-file-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            01. File Desain
          </h2>
          {file && (
            <span className="text-xs font-mono font-semibold text-brand-700 dark:text-blue-400">
              {file.fileType.toUpperCase()}
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,application/pdf,.png,.jpg,.jpeg,.pdf"
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (chosen) {
              onFileSelected(chosen);
              e.target.value = '';
            }
          }}
        />

        {!file ? (
          <button
            type="button"
            aria-label="Unggah file desain PDF, PNG, atau JPG"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) onFileSelected(dropped);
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
              <span className="font-semibold text-brand-700 dark:text-blue-400">Ketuk untuk unggah</span> atau seret
              file ke sini
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">PDF (Vektor) · PNG (Transparan) · JPG</p>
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
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) onFileSelected(dropped);
            }}
            className={`rounded-xl border p-3.5 transition-colors ${
              isDragging
                ? 'border-brand-600 bg-brand-50/40 dark:bg-blue-950/35'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Ganti file desain"
                aria-label="Ganti file desain"
                className="w-14 h-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shrink-0 overflow-hidden hover:border-brand-500 transition-colors"
              >
                <img
                  src={file.thumbUrl}
                  alt={`Pratinjau ${file.fileName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={file.fileName}>
                  {file.fileName}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5">
                  {file.fileType === 'pdf'
                    ? `${file.origW.toFixed(2)} × ${file.origH.toFixed(2)} cm (Vektor)`
                    : `${file.pixelW} × ${file.pixelH} px`}
                </p>
                <p className="text-xs text-brand-700 dark:text-blue-400 font-medium mt-0.5 truncate">
                  {file.metaSource}
                </p>
              </div>
              <button
                type="button"
                onClick={onRemoveFile}
                aria-label="Hapus File"
                title="Hapus File"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {file?.missingDpi && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <label htmlFor="fallbackDpiSelect" className="text-xs font-medium text-amber-900 dark:text-amber-200 leading-snug">
                Metadata DPI tidak ditemukan. Pilih <strong>Asumsi DPI Asli</strong>:
              </label>
            </div>
            <select
              id="fallbackDpiSelect"
              value={assumedDpi}
              onChange={(e) => onAssumedDpiChange(Number(e.target.value))}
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

      {/* 2. Ukuran Cetak File */}
      <section className="space-y-3" aria-labelledby="section-size-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-size-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            02. Ukuran Cetak File
          </h2>
          {effectiveDpi && (
            <span
              data-testid="effective-dpi-label"
              className={`text-xs font-mono tabular-nums font-semibold ${dpiColorClass}`}
            >
              {effectiveDpi.label}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Mode ukuran cetak file"
          className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 gap-1"
        >
          <button
            type="button"
            aria-pressed={sizeMode === 'original'}
            onClick={() => onSizeModeChange('original')}
            className={`min-h-[40px] py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              sizeMode === 'original'
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Ikut Ukuran Asli (1:1)
          </button>
          <button
            type="button"
            aria-pressed={sizeMode === 'custom'}
            onClick={() => onSizeModeChange('custom')}
            className={`min-h-[40px] py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              sizeMode === 'custom'
                ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-blue-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Ukuran Custom (cm)
          </button>
        </div>

        {sizeMode === 'original' ? (
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-mono tabular-nums font-semibold text-emerald-900 dark:text-emerald-200 truncate">
              {file
                ? `${file.origW.toFixed(2)} × ${file.origH.toFixed(2)} cm — Terkunci 1:1`
                : 'Belum ada file dimuat'}
            </span>
          </div>
        ) : (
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
                  value={customW}
                  onChange={(e) => onCustomWChange(e.target.value)}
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
                  value={customH}
                  onChange={(e) => onCustomHChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-pressed={lockRatio}
                onClick={onToggleLockRatio}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  lockRatio
                    ? 'bg-brand-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-300 border-brand-200 dark:border-blue-800'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {lockRatio ? (
                  <Link className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {lockRatio ? 'Kunci Rasio: Aktif' : 'Kunci Rasio: Bebas'}
              </button>
              <button
                type="button"
                disabled={!file}
                onClick={onResetOriginalSize}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Asli
              </button>
            </div>
          </div>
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
          <label className="flex items-center justify-between min-h-[44px] cursor-pointer px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tanda Potong (Crop Marks 0.15 mm)
            </span>
            <input
              type="checkbox"
              checked={cropMarks}
              onChange={(e) => onCropMarksChange(e.target.checked)}
              className="w-5 h-5 rounded accent-brand-600 border-slate-300 dark:border-slate-700"
            />
          </label>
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
