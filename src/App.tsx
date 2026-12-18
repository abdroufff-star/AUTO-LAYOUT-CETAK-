import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AppHeader } from './components/AppHeader';
import { CostCalculatorPanel } from './components/CostCalculatorPanel';
import { ExportPanel } from './components/ExportPanel';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PreviewWorkspace } from './components/PreviewWorkspace';
import { SettingsPanel } from './components/SettingsPanel';
import {
  MEDIA_PRESETS,
  type LayoutMode,
  type LoadedDesignFile,
  type MobileTab,
  type SavedMediaPreset,
  type SizeMode,
  type ToastMessage,
} from './types/layout';
import { exportPDFLossless, exportPNG300Dpi } from './utils/exporters';
import { loadDesignFile } from './utils/fileProcessor';
import {
  calculateEffectiveDpi,
  calculateLayout,
  calculatePrintCost,
  computeLayoutStats,
  generateSmartFilename,
} from './utils/layoutEngine';
import {
  buildPresetShortTag,
  createSavedMediaPreset,
  deleteSavedMediaPreset,
  loadInitialTheme,
  loadSavedMediaPresets,
  persistSavedMediaPresets,
  persistTheme,
  upsertSavedMediaPreset,
} from './utils/mediaPresets';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const isDark = theme === 'dark';

  const [mobileTab, setMobileTab] = useState<MobileTab>('settings');
  const [zoom, setZoom] = useState<number>(1);

  // Media & layout settings
  const [savedPresets, setSavedPresets] = useState<SavedMediaPreset[]>(loadSavedMediaPresets);
  const [mediaPreset, setMediaPreset] = useState<string>('31x47');
  const [mediaPresetLabel, setMediaPresetLabel] = useState<string>('A3Plus');
  const [mediaWInput, setMediaWInput] = useState<string>('31');
  const [mediaHInput, setMediaHInput] = useState<string>('47');
  const [marginInput, setMarginInput] = useState<string>('0');
  const [gapInput, setGapInput] = useState<string>('0');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('auto');
  const [cropMarks, setCropMarks] = useState<boolean>(true);
  const [autoCenter, setAutoCenter] = useState<boolean>(true);
  const [pngTransparent, setPngTransparent] = useState<boolean>(true);

  // Loaded design file & sizing
  const [file, setFile] = useState<LoadedDesignFile | null>(null);
  const [assumedDpi, setAssumedDpi] = useState<number>(300);
  const [sizeMode, setSizeMode] = useState<SizeMode>('original');
  const [customWInput, setCustomWInput] = useState<string>('10');
  const [customHInput, setCustomHInput] = useState<string>('7');
  const [lockRatio, setLockRatio] = useState<boolean>(true);

  // Print cost estimator state
  const [sheetCountInput, setSheetCountInput] = useState<string>('1');
  const [pricePerSheetInput, setPricePerSheetInput] = useState<string>('5000');

  // Output filename state
  const [outputFileName, setOutputFileName] = useState<string>('ARUNIKA_A3Plus_0pcs');
  const [userEditedFilename, setUserEditedFilename] = useState<boolean>(false);

  // Loading & toast feedback
  const [loading, setLoading] = useState<{ title: string; desc: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    persistTheme(theme);
  }, [isDark, theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Revoke previous object URLs on replacement or unmount
  const prevThumbUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevThumbUrlRef.current;
    if (prev && prev.startsWith('blob:') && prev !== file?.thumbUrl) {
      URL.revokeObjectURL(prev);
    }
    prevThumbUrlRef.current = file?.thumbUrl ?? null;
  }, [file]);

  const mediaW = useMemo(() => {
    const v = parseFloat(mediaWInput);
    return !Number.isNaN(v) && v >= 1 ? v : 31;
  }, [mediaWInput]);

  const mediaH = useMemo(() => {
    const v = parseFloat(mediaHInput);
    return !Number.isNaN(v) && v >= 1 ? v : 47;
  }, [mediaHInput]);

  const margin = useMemo(() => {
    const v = parseFloat(marginInput);
    return !Number.isNaN(v) && v >= 0 ? v : 0;
  }, [marginInput]);

  const gap = useMemo(() => {
    const v = parseFloat(gapInput);
    return !Number.isNaN(v) && v >= 0 ? v : 0;
  }, [gapInput]);

  const activeSize = useMemo(() => {
    if (!file) return { w: 0, h: 0 };
    if (sizeMode === 'custom') {
      const cw = parseFloat(customWInput);
      const ch = parseFloat(customHInput);
      return {
        w: !Number.isNaN(cw) && cw >= 0.5 ? cw : file.origW,
        h: !Number.isNaN(ch) && ch >= 0.5 ? ch : file.origH,
      };
    }
    return { w: file.origW, h: file.origH };
  }, [file, sizeMode, customWInput, customHInput]);

  const layoutItems = useMemo(() => {
    if (!file) return [];
    return calculateLayout({
      mediaW,
      mediaH,
      margin,
      gap,
      itemW: activeSize.w,
      itemH: activeSize.h,
      mode: layoutMode,
      autoCenter,
    });
  }, [file, mediaW, mediaH, margin, gap, activeSize.w, activeSize.h, layoutMode, autoCenter]);

  const stats = useMemo(
    () =>
      computeLayoutStats({
        items: layoutItems,
        hasFile: Boolean(file),
        mediaW,
        mediaH,
        activeW: activeSize.w,
        activeH: activeSize.h,
      }),
    [layoutItems, file, mediaW, mediaH, activeSize.w, activeSize.h]
  );

  const effectiveDpi = useMemo(() => {
    if (!file) return null;
    return calculateEffectiveDpi({
      fileType: file.fileType,
      pixelW: file.pixelW,
      pixelH: file.pixelH,
      activeW: activeSize.w,
      activeH: activeSize.h,
    });
  }, [file, activeSize.w, activeSize.h]);

  const costEstimate = useMemo(() => {
    const parsedSheets = parseInt(sheetCountInput, 10);
    const parsedPrice = parseFloat(pricePerSheetInput);
    return calculatePrintCost({
      sheetCount: Number.isNaN(parsedSheets) ? 0 : parsedSheets,
      pricePerSheet: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
      itemsPerSheet: layoutItems.length,
    });
  }, [sheetCountInput, pricePerSheetInput, layoutItems.length]);

  const handleStepSheets = useCallback((delta: number) => {
    setSheetCountInput((prev) => {
      const current = parseInt(prev, 10);
      const base = Number.isNaN(current) ? 1 : current;
      return String(Math.max(1, base + delta));
    });
  }, []);

  // Keep output filename synchronized unless manually edited
  useEffect(() => {
    if (!userEditedFilename) {
      setOutputFileName(
        generateSmartFilename({
          baseName: file?.baseName ?? '',
          mediaPresetLabel,
          mediaW,
          mediaH,
          pcs: layoutItems.length,
        })
      );
    }
  }, [userEditedFilename, file?.baseName, mediaPresetLabel, mediaW, mediaH, layoutItems.length]);

  const canExport = Boolean(file) && layoutItems.length > 0;

  const handleFileSelected = useCallback(
    async (selected: File) => {
      setLoading({
        title: 'Membaca File Asli...',
        desc: 'Mendeteksi dimensi fisik & metadata DPI',
      });
      try {
        const loaded = await loadDesignFile(selected, assumedDpi);
        setFile(loaded);
        setCustomWInput(String(Number(loaded.origW.toFixed(2))));
        setCustomHInput(String(Number(loaded.origH.toFixed(2))));
        setUserEditedFilename(false);
        showToast(
          `${loaded.fileType === 'pdf' ? 'PDF' : 'Gambar'} dimuat (${loaded.origW.toFixed(2)} × ${loaded.origH.toFixed(2)} cm)`
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal membaca file. Pastikan file valid.';
        showToast(msg, 'error');
      } finally {
        setLoading(null);
      }
    },
    [assumedDpi, showToast]
  );

  const handleRemoveFile = useCallback(() => {
    setFile(null);
    setUserEditedFilename(false);
  }, []);

  const handleAssumedDpiChange = useCallback(
    (dpi: number) => {
      setAssumedDpi(dpi);
      if (!file || !file.missingDpi) return;
      const newW = (file.pixelW / dpi) * 2.54;
      const newH = (file.pixelH / dpi) * 2.54;
      setFile({
        ...file,
        origW: newW,
        origH: newH,
        metaSource: `Asumsi ${dpi} DPI (Tanpa metadata DPI)`,
      });
      setCustomWInput(String(Number(newW.toFixed(2))));
      setCustomHInput(String(Number(newH.toFixed(2))));
    },
    [file]
  );

  const handleCustomWChange = useCallback(
    (val: string) => {
      setCustomWInput(val);
      const parsed = parseFloat(val);
      if (!Number.isNaN(parsed) && parsed >= 0.5 && lockRatio && file && file.origW > 0) {
        const proportionalH = Number((parsed * (file.origH / file.origW)).toFixed(2));
        setCustomHInput(String(proportionalH));
      }
    },
    [lockRatio, file]
  );

  const handleCustomHChange = useCallback(
    (val: string) => {
      setCustomHInput(val);
      const parsed = parseFloat(val);
      if (!Number.isNaN(parsed) && parsed >= 0.5 && lockRatio && file && file.origH > 0) {
        const proportionalW = Number((parsed * (file.origW / file.origH)).toFixed(2));
        setCustomWInput(String(proportionalW));
      }
    },
    [lockRatio, file]
  );

  const handleResetOriginalSize = useCallback(() => {
    if (!file) return;
    setCustomWInput(String(Number(file.origW.toFixed(2))));
    setCustomHInput(String(Number(file.origH.toFixed(2))));
    showToast('Ukuran dikembalikan ke ukuran asli.');
  }, [file, showToast]);

  const handleMediaPresetChange = useCallback(
    (presetVal: string) => {
      setMediaPreset(presetVal);
      if (presetVal.startsWith('saved:')) {
        const id = presetVal.slice('saved:'.length);
        const saved = savedPresets.find((p) => p.id === id);
        if (saved) {
          setMediaPresetLabel(buildPresetShortTag(saved.name));
          setMediaWInput(String(saved.width));
          setMediaHInput(String(saved.height));
          setMarginInput(String(saved.margin));
          setGapInput(String(saved.gap));
        }
        return;
      }
      const match = MEDIA_PRESETS.find((p) => p.value === presetVal);
      setMediaPresetLabel(match?.shortTag ?? '');
      if (match?.width && match?.height) {
        setMediaWInput(String(match.width));
        setMediaHInput(String(match.height));
      }
    },
    [savedPresets]
  );

  const handleSaveMediaPreset = useCallback(
    (name: string): boolean => {
      try {
        const nextPreset = createSavedMediaPreset({
          name,
          width: mediaW,
          height: mediaH,
          margin,
          gap,
        });
        const { presets: nextList, saved, updated } = upsertSavedMediaPreset(
          savedPresets,
          nextPreset
        );
        setSavedPresets(nextList);
        persistSavedMediaPresets(nextList);
        setMediaPreset(`saved:${saved.id}`);
        setMediaPresetLabel(buildPresetShortTag(saved.name));
        showToast(
          updated
            ? `Preset media "${saved.name}" diperbarui.`
            : `Preset media "${saved.name}" berhasil disimpan.`
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan preset media.';
        showToast(msg, 'error');
        return false;
      }
    },
    [mediaW, mediaH, margin, gap, savedPresets, showToast]
  );

  const handleDeleteMediaPreset = useCallback(
    (id: string) => {
      const target = savedPresets.find((p) => p.id === id);
      const nextList = deleteSavedMediaPreset(savedPresets, id);
      setSavedPresets(nextList);
      persistSavedMediaPresets(nextList);
      if (mediaPreset === `saved:${id}`) {
        setMediaPreset('custom');
        setMediaPresetLabel('');
      }
      if (target) {
        showToast(`Preset media "${target.name}" dihapus.`);
      }
    },
    [savedPresets, mediaPreset, showToast]
  );

  const handleMediaWChange = useCallback((val: string) => {
    setMediaWInput(val);
    setMediaPreset('custom');
    setMediaPresetLabel('');
  }, []);

  const handleMediaHChange = useCallback((val: string) => {
    setMediaHInput(val);
    setMediaPreset('custom');
    setMediaPresetLabel('');
  }, []);

  const handleMarginChange = useCallback((val: string) => {
    setMarginInput(val);
    setMediaPreset((prev) => (prev.startsWith('saved:') ? 'custom' : prev));
  }, []);

  const handleGapChange = useCallback((val: string) => {
    setGapInput(val);
    setMediaPreset((prev) => (prev.startsWith('saved:') ? 'custom' : prev));
  }, []);

  const handleSwapOrientation = useCallback(() => {
    setMediaWInput(String(mediaH));
    setMediaHInput(String(mediaW));
    setMediaPreset('custom');
    setMediaPresetLabel('');
  }, [mediaW, mediaH]);

  const handleResetAutoName = useCallback(() => {
    setUserEditedFilename(false);
    setOutputFileName(
      generateSmartFilename({
        baseName: file?.baseName ?? '',
        mediaPresetLabel,
        mediaW,
        mediaH,
        pcs: layoutItems.length,
      })
    );
  }, [file?.baseName, mediaPresetLabel, mediaW, mediaH, layoutItems.length]);

  const handleExportPDF = useCallback(async () => {
    if (!file || layoutItems.length === 0) return;
    setLoading({
      title: 'Menyusun PDF 1:1 Lossless...',
      desc: `Menyematkan data ${file.fileType.toUpperCase()} asli tanpa rasterisasi`,
    });
    try {
      const savedName = await exportPDFLossless({
        file,
        items: layoutItems,
        mediaW,
        mediaH,
        activeW: activeSize.w,
        activeH: activeSize.h,
        cropMarks,
        rawOutputName: outputFileName,
      });
      showToast(`PDF Lossless "${savedName}" berhasil diunduh.`);
    } catch {
      showToast('Gagal mengekspor PDF. Pastikan file tidak terenkripsi.', 'error');
    } finally {
      setLoading(null);
    }
  }, [
    file,
    layoutItems,
    mediaW,
    mediaH,
    activeSize,
    cropMarks,
    outputFileName,
    showToast,
  ]);

  const handleExportPNG = useCallback(async () => {
    if (!file || layoutItems.length === 0) return;
    const bgModeText = pngTransparent ? 'Transparan (Alpha)' : 'Putih Solid';
    setLoading({
      title: `Merender PNG 300 DPI (${bgModeText})...`,
      desc: `${stats.outPxW} × ${stats.outPxH} px + Injeksi Metadata pHYs`,
    });
    try {
      const savedName = await exportPNG300Dpi({
        file,
        items: layoutItems,
        mediaW,
        mediaH,
        activeW: activeSize.w,
        activeH: activeSize.h,
        cropMarks,
        pngTransparent,
        rawOutputName: outputFileName,
      });
      showToast(`PNG 300 DPI (${bgModeText}) "${savedName}" berhasil diunduh.`);
    } catch {
      showToast(
        'Gagal mengekspor PNG 300 DPI (ukuran media terlalu besar untuk memori browser).',
        'error'
      );
    } finally {
      setLoading(null);
    }
  }, [
    file,
    layoutItems,
    mediaW,
    mediaH,
    activeSize,
    cropMarks,
    pngTransparent,
    outputFileName,
    stats.outPxW,
    stats.outPxH,
    showToast,
  ]);

  const handleZoomIn = useCallback(
    () => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2)))),
    []
  );
  const handleZoomOut = useCallback(
    () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2)))),
    []
  );
  const handleZoomReset = useCallback(() => setZoom(1), []);

  const showSidebarOnMobile = mobileTab === 'settings' || mobileTab === 'export';

  return (
    <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <AppHeader
        isDark={isDark}
        canExport={canExport}
        onToggleDark={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onExportPDF={handleExportPDF}
        onExportPNG={handleExportPNG}
      />

      <main className="flex-1 min-h-0 max-w-[1600px] w-full mx-auto flex flex-col lg:flex-row overflow-hidden">
        <aside
          aria-label="Panel pengaturan dan ekspor"
          className={`${
            showSidebarOnMobile ? 'block' : 'hidden'
          } lg:block w-full lg:w-[400px] xl:w-[430px] bg-white dark:bg-slate-900 lg:border-r border-slate-200 dark:border-slate-800 flex-1 lg:flex-none lg:h-full overflow-y-auto shrink-0 transition-colors`}
        >
          <div className="p-4 sm:p-5 space-y-6 pb-8">
            <div className={mobileTab === 'settings' ? 'block space-y-6' : 'hidden lg:block lg:space-y-6'}>
              <SettingsPanel
                file={file}
                assumedDpi={assumedDpi}
                sizeMode={sizeMode}
                customW={customWInput}
                customH={customHInput}
                lockRatio={lockRatio}
                effectiveDpi={effectiveDpi}
                mediaPreset={mediaPreset}
                savedPresets={savedPresets}
                mediaW={mediaWInput}
                mediaH={mediaHInput}
                margin={marginInput}
                gap={gapInput}
                layoutMode={layoutMode}
                cropMarks={cropMarks}
                autoCenter={autoCenter}
                onFileSelected={handleFileSelected}
                onRemoveFile={handleRemoveFile}
                onAssumedDpiChange={handleAssumedDpiChange}
                onSizeModeChange={setSizeMode}
                onCustomWChange={handleCustomWChange}
                onCustomHChange={handleCustomHChange}
                onToggleLockRatio={() => setLockRatio((prev) => !prev)}
                onResetOriginalSize={handleResetOriginalSize}
                onMediaPresetChange={handleMediaPresetChange}
                onSaveMediaPreset={handleSaveMediaPreset}
                onDeleteMediaPreset={handleDeleteMediaPreset}
                onMediaWChange={handleMediaWChange}
                onMediaHChange={handleMediaHChange}
                onSwapOrientation={handleSwapOrientation}
                onMarginChange={handleMarginChange}
                onGapChange={handleGapChange}
                onLayoutModeChange={setLayoutMode}
                onCropMarksChange={setCropMarks}
                onAutoCenterChange={setAutoCenter}
              />
            </div>

            <hr className="hidden lg:block border-slate-200/80 dark:border-slate-800" />

            <div className={mobileTab === 'export' ? 'block space-y-6' : 'hidden lg:block lg:space-y-6'}>
              <CostCalculatorPanel
                sheetCountInput={sheetCountInput}
                pricePerSheetInput={pricePerSheetInput}
                itemsPerSheet={layoutItems.length}
                estimate={costEstimate}
                onSheetCountChange={setSheetCountInput}
                onPricePerSheetChange={setPricePerSheetInput}
                onStepSheets={handleStepSheets}
              />

              <hr className="border-slate-200/80 dark:border-slate-800" />

              <ExportPanel
                outputFileName={outputFileName}
                pngTransparent={pngTransparent}
                canExport={canExport}
                onOutputFileNameChange={(val) => {
                  setUserEditedFilename(true);
                  setOutputFileName(val);
                }}
                onResetAutoName={handleResetAutoName}
                onPngTransparentChange={setPngTransparent}
                onExportPDF={handleExportPDF}
                onExportPNG={handleExportPNG}
              />
            </div>
          </div>
        </aside>

        <PreviewWorkspace
          visible={mobileTab === 'preview'}
          isDark={isDark}
          file={file}
          items={layoutItems}
          mediaW={mediaW}
          mediaH={mediaH}
          margin={margin}
          activeW={activeSize.w}
          activeH={activeSize.h}
          sizeMode={sizeMode}
          pngTransparent={pngTransparent}
          cropMarks={cropMarks}
          zoom={zoom}
          stats={stats}
          onToggleTransparent={() => setPngTransparent((prev) => !prev)}
          onToggleCropMarks={() => setCropMarks((prev) => !prev)}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
        />
      </main>

      <MobileBottomNav
        activeTab={mobileTab}
        itemCount={stats.count}
        onSelectTab={setMobileTab}
      />

      {/* Loading Overlay */}
      {loading && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="loading-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 max-w-xs w-full text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-brand-50 dark:bg-blue-950/60 text-brand-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <h3 id="loading-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {loading.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{loading.desc}</p>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 lg:bottom-5 right-4 left-4 sm:left-auto sm:right-5 z-50 flex justify-center sm:justify-end pointer-events-none"
        >
          <div className="bg-slate-900 dark:bg-slate-800 text-white border border-slate-800 dark:border-slate-700 px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs sm:text-sm font-medium max-w-sm">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
