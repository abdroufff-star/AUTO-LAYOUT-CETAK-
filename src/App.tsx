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
  type DesignFileEntry,
  type LayoutMode,
  type LoadedDesignFile,
  type MobileTab,
  type MultiFilePackSpec,
  type QtyMode,
  type SavedMediaPreset,
  type SizeMode,
  type ToastMessage,
} from './types/layout';
import {
  exportPDFLossless,
  exportPNG300Dpi,
  exportSeparatePDFsZip,
  exportSeparatePNGsZip,
} from './utils/exporters';
import { loadDesignFile } from './utils/fileProcessor';
import {
  calculateEffectiveDpi,
  calculateMultiSheetLayout,
  calculatePrintCost,
  computeDefaultBatchQty,
  computeDuplicateQty,
  computeMultiLayoutStats,
  findFitToOneSheetScale,
  generateSmartFilename,
  shouldAutoDisableCropMarks,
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

function getEntryActiveSize(entry: DesignFileEntry): { w: number; h: number } {
  if (entry.sizeMode === 'custom') {
    const cw = parseFloat(entry.customWInput);
    const ch = parseFloat(entry.customHInput);
    return {
      w: !Number.isNaN(cw) && cw >= 0.5 ? cw : entry.file.origW,
      h: !Number.isNaN(ch) && ch >= 0.5 ? ch : entry.file.origH,
    };
  }
  return { w: entry.file.origW, h: entry.file.origH };
}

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
  const [allowCropMarksOnPng, setAllowCropMarksOnPng] = useState<boolean>(false);
  const [autoCenter, setAutoCenter] = useState<boolean>(true);
  const [targetPerSheet, setTargetPerSheet] = useState<number | null>(null);
  const [pngTransparent, setPngTransparent] = useState<boolean>(true);

  // Multi-file design queue & selected file for size inspection/editing
  const [entries, setEntries] = useState<DesignFileEntry[]>([]);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);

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
  const blobUrlsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    persistTheme(theme);
  }, [isDark, theme]);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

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

  const activeDimensionsByFile = useMemo(() => {
    const map: Record<string, { w: number; h: number }> = {};
    for (const entry of entries) {
      map[entry.id] = getEntryActiveSize(entry);
    }
    return map;
  }, [entries]);

  const packSpecs: MultiFilePackSpec[] = useMemo(
    () =>
      entries.map((entry) => {
        const dims = activeDimensionsByFile[entry.id] ?? {
          w: entry.file.origW,
          h: entry.file.origH,
        };
        return {
          id: entry.id,
          w: dims.w,
          h: dims.h,
          qtyMode: entry.qtyMode,
          qty: entry.qty,
        };
      }),
    [entries, activeDimensionsByFile]
  );

  const multiSheet = useMemo(
    () =>
      calculateMultiSheetLayout({
        mediaW,
        mediaH,
        margin,
        gap,
        files: packSpecs,
        mode: layoutMode,
        autoCenter,
        targetPerSheet,
      }),
    [mediaW, mediaH, margin, gap, packSpecs, layoutMode, autoCenter, targetPerSheet]
  );

  const safeSheetIndex =
    multiSheet.totalSheets > 0
      ? Math.min(activeSheetIndex, multiSheet.totalSheets - 1)
      : 0;

  useEffect(() => {
    if (activeSheetIndex !== safeSheetIndex) {
      setActiveSheetIndex(safeSheetIndex);
    }
  }, [activeSheetIndex, safeSheetIndex]);

  // Automatically sync cost calculator sheet count when layout spans multiple sheets
  useEffect(() => {
    if (entries.length > 0 && multiSheet.totalSheets >= 1) {
      setSheetCountInput(String(multiSheet.totalSheets));
    }
  }, [entries.length, multiSheet.totalSheets]);

  const activeSheet = multiSheet.sheets[safeSheetIndex] ?? null;
  const layoutItems = activeSheet?.items ?? [];

  const stats = useMemo(
    () =>
      computeMultiLayoutStats({
        items: layoutItems,
        fileCount: entries.length,
        mediaW,
        mediaH,
      }),
    [layoutItems, entries.length, mediaW, mediaH]
  );

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? entries[0] ?? null,
    [entries, selectedEntryId]
  );

  const targetSampleSize = useMemo(() => {
    if (targetPerSheet === null) return null;
    const firstItem = multiSheet.sheets[0]?.items[0];
    if (!firstItem) return null;
    return { w: firstItem.activeW, h: firstItem.activeH };
  }, [targetPerSheet, multiSheet.sheets]);

  const selectedEffectiveDpi = useMemo(() => {
    if (!selectedEntry) return null;
    const placedMatch =
      targetPerSheet !== null
        ? multiSheet.sheets
            .flatMap((s) => s.items)
            .find((it) => it.fileId === selectedEntry.id)
        : null;
    const dims = placedMatch
      ? { w: placedMatch.activeW, h: placedMatch.activeH }
      : (activeDimensionsByFile[selectedEntry.id] ?? {
          w: selectedEntry.file.origW,
          h: selectedEntry.file.origH,
        });
    return calculateEffectiveDpi({
      fileType: selectedEntry.file.fileType,
      pixelW: selectedEntry.file.pixelW,
      pixelH: selectedEntry.file.pixelH,
      activeW: dims.w,
      activeH: dims.h,
    });
  }, [selectedEntry, activeDimensionsByFile, targetPerSheet, multiSheet.sheets]);

  const sourcesByFileId = useMemo(() => {
    const map = new Map<string, HTMLCanvasElement>();
    for (const entry of entries) {
      map.set(entry.id, entry.file.previewCanvasSrc);
    }
    return map;
  }, [entries]);

  const filesById = useMemo(() => {
    const map = new Map<string, LoadedDesignFile>();
    for (const entry of entries) {
      map.set(entry.id, entry.file);
    }
    return map;
  }, [entries]);

  const fileTypesByFileId = useMemo(() => {
    const map = new Map<string, 'pdf' | 'png' | 'jpeg'>();
    for (const entry of entries) {
      map.set(entry.id, entry.file.fileType);
    }
    return map;
  }, [entries]);

  const activeFileSummary = useMemo(() => {
    if (entries.length === 0) {
      return { title: '—', subtitle: 'Belum ada file' };
    }
    if (multiSheet.totalSheets > 1) {
      return {
        title: `${multiSheet.totalSheets} Lembar`,
        subtitle: `Lembar ${safeSheetIndex + 1}/${multiSheet.totalSheets} · ${entries.length} file`,
      };
    }
    if (entries.length === 1) {
      const only = entries[0];
      if (targetPerSheet !== null && targetSampleSize) {
        return {
          title: `${targetSampleSize.w.toFixed(2)} × ${targetSampleSize.h.toFixed(2)} cm`,
          subtitle: `Auto Skala · Target ${targetPerSheet}/lembar`,
        };
      }
      const dims = activeDimensionsByFile[only.id] ?? {
        w: only.file.origW,
        h: only.file.origH,
      };
      return {
        title: `${dims.w.toFixed(2)} × ${dims.h.toFixed(2)} cm`,
        subtitle: only.sizeMode === 'original' ? 'Mode: Ukuran Asli (1:1)' : 'Mode: Ukuran Custom',
      };
    }
    const exactRequested = multiSheet.totalRequested;
    return {
      title: `${entries.length} File Campuran`,
      subtitle:
        targetPerSheet !== null
          ? `Target ${targetPerSheet}/lembar · ${multiSheet.totalPlaced} pcs`
          : exactRequested > 0
            ? `Target ${exactRequested} pcs · ${multiSheet.totalPlaced} pcs masuk`
            : `${multiSheet.totalPlaced} pcs di 1 lembar`,
    };
  }, [
    entries,
    activeDimensionsByFile,
    multiSheet.totalSheets,
    multiSheet.totalRequested,
    multiSheet.totalPlaced,
    safeSheetIndex,
    targetPerSheet,
    targetSampleSize,
  ]);

  const costEstimate = useMemo(() => {
    const parsedSheets = parseInt(sheetCountInput, 10);
    const parsedPrice = parseFloat(pricePerSheetInput);
    return calculatePrintCost({
      sheetCount: Number.isNaN(parsedSheets) ? 0 : parsedSheets,
      pricePerSheet: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
      itemsPerSheet: layoutItems.length,
      multiSheetSetSheets: multiSheet.totalSheets,
      multiSheetSetPcs: multiSheet.totalPlaced,
    });
  }, [
    sheetCountInput,
    pricePerSheetInput,
    layoutItems.length,
    multiSheet.totalSheets,
    multiSheet.totalPlaced,
  ]);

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
          baseName: entries[0]?.file.baseName ?? '',
          fileCount: entries.length,
          totalSheets: multiSheet.totalSheets,
          mediaPresetLabel,
          mediaW,
          mediaH,
          pcs: multiSheet.totalPlaced,
        })
      );
    }
  }, [
    userEditedFilename,
    entries,
    multiSheet.totalSheets,
    multiSheet.totalPlaced,
    mediaPresetLabel,
    mediaW,
    mediaH,
  ]);

  const canExport = entries.length > 0 && multiSheet.totalPlaced > 0;

  const handleFilesSelected = useCallback(
    async (selectedFiles: File[]) => {
      if (selectedFiles.length === 0) return;
      setLoading({
        title:
          selectedFiles.length > 1
            ? `Membaca ${selectedFiles.length} File Desain...`
            : 'Membaca File Asli...',
        desc: 'Mendeteksi dimensi fisik & metadata DPI',
      });

      const loadedEntries: DesignFileEntry[] = [];
      let failedCount = 0;

      try {
        for (const rawFile of selectedFiles) {
          try {
            const loaded = await loadDesignFile(rawFile, 300);
            if (loaded.thumbUrl.startsWith('blob:')) {
              blobUrlsRef.current.add(loaded.thumbUrl);
            }
            const id = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            loadedEntries.push({
              id,
              file: loaded,
              assumedDpi: 300,
              sizeMode: 'original',
              customWInput: String(Number(loaded.origW.toFixed(2))),
              customHInput: String(Number(loaded.origH.toFixed(2))),
              lockRatio: true,
              qtyMode: 'exact',
              qty: 10,
            });
          } catch {
            failedCount++;
          }
        }

        if (loadedEntries.length === 0) {
          showToast('Gagal membaca file. Gunakan format PDF, PNG, atau JPG/JPEG yang valid.', 'error');
          return;
        }

        const prevEntries = entries;
        const isSingleFirstFile = prevEntries.length === 0 && loadedEntries.length === 1;
        const defaultBatchQty = computeDefaultBatchQty({
          newFiles: loadedEntries.map((e) => ({ w: e.file.origW, h: e.file.origH })),
          mediaW,
          mediaH,
          margin,
          existingCount: prevEntries.length,
        });

        let nextEntries: DesignFileEntry[];
        if (isSingleFirstFile) {
          nextEntries = [{ ...loadedEntries[0], qtyMode: 'fill', qty: 10 }];
        } else {
          // When combining multiple files, convert a lone auto-fill file using the smart default qty
          const normalizedPrev: DesignFileEntry[] =
            prevEntries.length === 1 && prevEntries[0].qtyMode === 'fill'
              ? [{ ...prevEntries[0], qtyMode: 'exact', qty: defaultBatchQty }]
              : prevEntries;
          const normalizedNew: DesignFileEntry[] = loadedEntries.map((e) => ({
            ...e,
            qtyMode: 'exact',
            qty: defaultBatchQty,
          }));
          nextEntries = [...normalizedPrev, ...normalizedNew];
        }

        setEntries(nextEntries);
        setSelectedEntryId(loadedEntries[0].id);
        setActiveSheetIndex(0);
        setUserEditedFilename(false);

        const nextFileTypes = nextEntries.map((e) => e.file.fileType);
        const allPng = shouldAutoDisableCropMarks(nextFileTypes);
        const uploadedHasPng = loadedEntries.some((e) => e.file.fileType === 'png');

        if (prevEntries.length === 0) {
          setAllowCropMarksOnPng(false);
          setCropMarks(!allPng);
        } else if (allPng && !allowCropMarksOnPng) {
          setCropMarks(false);
        }

        const pngAutoNote =
          uploadedHasPng && (prevEntries.length === 0 || !allowCropMarksOnPng)
            ? ' · PNG otomatis tanpa tanda potong'
            : '';

        if (loadedEntries.length === 1 && failedCount === 0) {
          const f = loadedEntries[0].file;
          showToast(
            `${f.fileType === 'pdf' ? 'PDF' : 'Gambar'} dimuat (${f.origW.toFixed(2)} × ${f.origH.toFixed(2)} cm)${pngAutoNote}`
          );
        } else if (failedCount > 0) {
          showToast(
            `${loadedEntries.length} file dimuat ke media (${failedCount} file dilewati karena format tidak valid).`,
            'error'
          );
        } else {
          showToast(
            `${loadedEntries.length} file masuk otomatis (masing-masing ${defaultBatchQty} pcs)${pngAutoNote}.`
          );
        }
      } finally {
        setLoading(null);
      }
    },
    [entries, mediaW, mediaH, margin, allowCropMarksOnPng, showToast]
  );

  const handleSelectEntry = useCallback(
    (id: string) => {
      setSelectedEntryId(id);
      const sheetIndices = multiSheet.sheetIndicesByFile[id];
      if (sheetIndices && sheetIndices.length > 0) {
        setActiveSheetIndex(sheetIndices[0]);
      }
    },
    [multiSheet.sheetIndicesByFile]
  );

  const handleRemoveEntry = useCallback(
    (id: string) => {
      const target = entries.find((e) => e.id === id);
      if (target && target.file.thumbUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.file.thumbUrl);
        blobUrlsRef.current.delete(target.file.thumbUrl);
      }
      const next = entries.filter((e) => e.id !== id);
      setEntries(next);
      setSelectedEntryId((curr) => (curr === id ? (next[0]?.id ?? null) : curr));
      setUserEditedFilename(false);

      if (next.length === 0) {
        setActiveSheetIndex(0);
        setSheetCountInput('1');
        setCropMarks(true);
        setAllowCropMarksOnPng(false);
      } else if (
        shouldAutoDisableCropMarks(next.map((e) => e.file.fileType)) &&
        !allowCropMarksOnPng
      ) {
        setCropMarks(false);
      }
    },
    [entries, allowCropMarksOnPng]
  );

  const handleClearAllEntries = useCallback(() => {
    setEntries((prev) => {
      for (const e of prev) {
        if (e.file.thumbUrl.startsWith('blob:')) {
          URL.revokeObjectURL(e.file.thumbUrl);
          blobUrlsRef.current.delete(e.file.thumbUrl);
        }
      }
      return [];
    });
    setSelectedEntryId(null);
    setActiveSheetIndex(0);
    setSheetCountInput('1');
    setUserEditedFilename(false);
    setCropMarks(true);
    setAllowCropMarksOnPng(false);
    showToast('Semua file desain dihapus dari lembar.');
  }, [showToast]);

  const handleEntryQtyChange = useCallback((id: string, qty: number) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, qty: Math.max(1, Math.min(400, qty)) } : e))
    );
  }, []);

  const handleSetAllQty = useCallback(
    (qty: number) => {
      const clamped = Math.max(1, Math.min(400, qty));
      setEntries((prev) => prev.map((e) => ({ ...e, qtyMode: 'exact', qty: clamped })));
      showToast(`Jumlah semua file diatur ke ${clamped} pcs.`);
    },
    [showToast]
  );

  const handleDuplicateEntryQty = useCallback(
    (id: string) => {
      setEntries((prev) =>
        prev.map((e) => {
          if (e.id !== id) return e;
          const nextQty = computeDuplicateQty({
            qtyMode: e.qtyMode,
            currentQty: e.qty,
            placedCount: multiSheet.placedByFile[id] ?? 0,
            maxQty: 400,
          });
          return { ...e, qtyMode: 'exact', qty: nextQty };
        })
      );
    },
    [multiSheet.placedByFile]
  );

  const handleEntryQtyModeChange = useCallback((id: string, mode: QtyMode) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, qtyMode: mode } : e)));
  }, []);

  const handleCropMarksChange = useCallback((checked: boolean) => {
    setCropMarks(checked);
    setAllowCropMarksOnPng(checked);
  }, []);

  const handleAssumedDpiChange = useCallback((id: string, dpi: number) => {
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== id || !entry.file.missingDpi) return entry;
        const newW = (entry.file.pixelW / dpi) * 2.54;
        const newH = (entry.file.pixelH / dpi) * 2.54;
        return {
          ...entry,
          assumedDpi: dpi,
          file: {
            ...entry.file,
            origW: newW,
            origH: newH,
            metaSource: `Asumsi ${dpi} DPI (Tanpa metadata DPI)`,
          },
          customWInput: String(Number(newW.toFixed(2))),
          customHInput: String(Number(newH.toFixed(2))),
        };
      })
    );
  }, []);

  const handleSizeModeChange = useCallback((id: string, mode: SizeMode) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, sizeMode: mode } : e)));
  }, []);

  const handleCustomWChange = useCallback((id: string, val: string) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        const parsed = parseFloat(val);
        let nextH = e.customHInput;
        if (!Number.isNaN(parsed) && parsed >= 0.5 && e.lockRatio && e.file.origW > 0) {
          nextH = String(Number((parsed * (e.file.origH / e.file.origW)).toFixed(2)));
        }
        return { ...e, customWInput: val, customHInput: nextH };
      })
    );
  }, []);

  const handleCustomHChange = useCallback((id: string, val: string) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        const parsed = parseFloat(val);
        let nextW = e.customWInput;
        if (!Number.isNaN(parsed) && parsed >= 0.5 && e.lockRatio && e.file.origH > 0) {
          nextW = String(Number((parsed * (e.file.origW / e.file.origH)).toFixed(2)));
        }
        return { ...e, customHInput: val, customWInput: nextW };
      })
    );
  }, []);

  const handleToggleLockRatio = useCallback((id: string) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, lockRatio: !e.lockRatio } : e)));
  }, []);

  const handleResetOriginalSize = useCallback(
    (id: string) => {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                customWInput: String(Number(e.file.origW.toFixed(2))),
                customHInput: String(Number(e.file.origH.toFixed(2))),
              }
            : e
        )
      );
      showToast('Ukuran file dikembalikan ke ukuran asli.');
    },
    [showToast]
  );

  const handleFitToOneSheet = useCallback(() => {
    const scale = findFitToOneSheetScale({
      mediaW,
      mediaH,
      margin,
      gap,
      files: packSpecs,
      mode: layoutMode,
    });
    if (scale === null) {
      showToast('Jumlah item terlalu banyak untuk muat di 1 lembar media ini.', 'error');
      return;
    }
    if (scale >= 1) {
      showToast('Semua file sudah muat dalam 1 lembar.');
      return;
    }

    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.qtyMode !== 'exact') return entry;
        const cur = getEntryActiveSize(entry);
        const scaledW = Math.max(0.5, Math.floor(cur.w * scale * 100) / 100);
        const scaledH = Math.max(0.5, Math.floor(cur.h * scale * 100) / 100);
        return {
          ...entry,
          sizeMode: 'custom',
          customWInput: String(scaledW),
          customHInput: String(scaledH),
        };
      })
    );
    showToast(`Skala file disesuaikan (${Math.round(scale * 100)}%) agar semua muat dalam 1 lembar.`);
  }, [mediaW, mediaH, margin, gap, packSpecs, layoutMode, showToast]);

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
        baseName: entries[0]?.file.baseName ?? '',
        fileCount: entries.length,
        totalSheets: multiSheet.totalSheets,
        mediaPresetLabel,
        mediaW,
        mediaH,
        pcs: multiSheet.totalPlaced,
      })
    );
  }, [entries, multiSheet.totalSheets, multiSheet.totalPlaced, mediaPresetLabel, mediaW, mediaH]);

  const handleExportPDFMerged = useCallback(async () => {
    if (entries.length === 0 || multiSheet.sheets.length === 0) return;
    setLoading({
      title:
        multiSheet.totalSheets > 1
          ? `Menyusun 1 PDF Gabungan (${multiSheet.totalSheets} Halaman)...`
          : 'Menyusun PDF 1:1 Lossless...',
      desc:
        entries.length > 1
          ? `Menyematkan ${entries.length} file asli ke dalam ${multiSheet.totalSheets} halaman PDF tanpa rasterisasi`
          : `Menyematkan data ${entries[0].file.fileType.toUpperCase()} asli tanpa rasterisasi`,
    });
    try {
      const savedName = await exportPDFLossless({
        filesById,
        sheets: multiSheet.sheets,
        mediaW,
        mediaH,
        cropMarks,
        allowCropMarksOnPng,
        rawOutputName: outputFileName,
      });
      showToast(
        multiSheet.totalSheets > 1
          ? `1 PDF gabungan (${multiSheet.totalSheets} halaman) "${savedName}" berhasil diunduh.`
          : `PDF Lossless "${savedName}" berhasil diunduh.`
      );
    } catch {
      showToast('Gagal mengekspor PDF. Pastikan file tidak terenkripsi.', 'error');
    } finally {
      setLoading(null);
    }
  }, [
    entries,
    filesById,
    multiSheet.sheets,
    multiSheet.totalSheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    outputFileName,
    showToast,
  ]);

  const handleExportPDF = useCallback(async () => {
    if (entries.length === 0 || multiSheet.sheets.length === 0) return;
    if (multiSheet.totalSheets <= 1) {
      await handleExportPDFMerged();
      return;
    }

    setLoading({
      title: `Menyiapkan ${multiSheet.totalSheets} File PDF Terpisah...`,
      desc: `Menyusun Lembar 1 dari ${multiSheet.totalSheets} (isi ${multiSheet.maxPerSheet}/file · Lossless)`,
    });
    try {
      const { zipName, fileCount } = await exportSeparatePDFsZip({
        filesById,
        sheets: multiSheet.sheets,
        mediaW,
        mediaH,
        cropMarks,
        allowCropMarksOnPng,
        rawOutputName: outputFileName,
        onProgress: (current, total) => {
          setLoading({
            title: `Menyiapkan ${total} File PDF Terpisah...`,
            desc: `Menyusun Lembar ${current} dari ${total} (isi ${multiSheet.maxPerSheet}/file · Lossless)`,
          });
        },
      });
      showToast(`${fileCount} file PDF siap cetak berhasil diunduh dalam arsip "${zipName}".`);
    } catch {
      showToast('Gagal mengekspor arsip PDF terpisah. Pastikan file tidak terenkripsi.', 'error');
    } finally {
      setLoading(null);
    }
  }, [
    entries.length,
    filesById,
    multiSheet.sheets,
    multiSheet.totalSheets,
    multiSheet.maxPerSheet,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    outputFileName,
    handleExportPDFMerged,
    showToast,
  ]);

  const handleExportPNGSingle = useCallback(async () => {
    if (entries.length === 0 || layoutItems.length === 0) return;
    const bgModeText = pngTransparent ? 'Transparan (Alpha)' : 'Putih Solid';
    const sheetInfo =
      multiSheet.totalSheets > 1
        ? ` Lembar ${safeSheetIndex + 1}/${multiSheet.totalSheets}`
        : '';
    setLoading({
      title: `Merender PNG 300 DPI${sheetInfo} (${bgModeText})...`,
      desc: `${stats.outPxW} × ${stats.outPxH} px + Injeksi Metadata pHYs`,
    });
    try {
      const savedName = await exportPNG300Dpi({
        filesById,
        items: layoutItems,
        mediaW,
        mediaH,
        cropMarks,
        allowCropMarksOnPng,
        pngTransparent,
        rawOutputName: outputFileName,
        sheetNumber: safeSheetIndex + 1,
        totalSheets: multiSheet.totalSheets,
      });
      showToast(`PNG 300 DPI${sheetInfo} (${bgModeText}) "${savedName}" berhasil diunduh.`);
    } catch {
      showToast(
        'Gagal mengekspor PNG 300 DPI (ukuran media terlalu besar untuk memori browser).',
        'error'
      );
    } finally {
      setLoading(null);
    }
  }, [
    entries.length,
    filesById,
    layoutItems,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    pngTransparent,
    outputFileName,
    safeSheetIndex,
    multiSheet.totalSheets,
    stats.outPxW,
    stats.outPxH,
    showToast,
  ]);

  const handleExportPNG = useCallback(async () => {
    if (entries.length === 0 || multiSheet.sheets.length === 0) return;
    if (multiSheet.totalSheets <= 1) {
      await handleExportPNGSingle();
      return;
    }

    const bgModeText = pngTransparent ? 'Transparan (Alpha)' : 'Putih Solid';
    setLoading({
      title: `Merender ${multiSheet.totalSheets} File PNG 300 DPI...`,
      desc: `Memproses Lembar 1 dari ${multiSheet.totalSheets} (${bgModeText} · ${stats.outPxW} × ${stats.outPxH} px)`,
    });
    try {
      const { zipName, fileCount } = await exportSeparatePNGsZip({
        filesById,
        sheets: multiSheet.sheets,
        mediaW,
        mediaH,
        cropMarks,
        allowCropMarksOnPng,
        pngTransparent,
        rawOutputName: outputFileName,
        onProgress: (current, total) => {
          setLoading({
            title: `Merender ${total} File PNG 300 DPI...`,
            desc: `Memproses Lembar ${current} dari ${total} (${bgModeText} · ${stats.outPxW} × ${stats.outPxH} px)`,
          });
        },
      });
      showToast(`${fileCount} file PNG 300 DPI berhasil diunduh dalam arsip "${zipName}".`);
    } catch {
      showToast(
        'Gagal mengekspor arsip PNG 300 DPI (ukuran media terlalu besar untuk memori browser).',
        'error'
      );
    } finally {
      setLoading(null);
    }
  }, [
    entries.length,
    filesById,
    multiSheet.sheets,
    multiSheet.totalSheets,
    mediaW,
    mediaH,
    cropMarks,
    allowCropMarksOnPng,
    pngTransparent,
    outputFileName,
    stats.outPxW,
    stats.outPxH,
    handleExportPNGSingle,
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
        totalSheets={multiSheet.totalSheets}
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
                entries={entries}
                selectedEntryId={selectedEntry?.id ?? null}
                placedByFile={multiSheet.placedByFile}
                sheetIndicesByFile={multiSheet.sheetIndicesByFile}
                totalSheets={multiSheet.totalSheets}
                activeDimensionsByFile={activeDimensionsByFile}
                selectedEffectiveDpi={selectedEffectiveDpi}
                mediaPreset={mediaPreset}
                savedPresets={savedPresets}
                mediaW={mediaWInput}
                mediaH={mediaHInput}
                margin={marginInput}
                gap={gapInput}
                layoutMode={layoutMode}
                cropMarks={cropMarks}
                allowCropMarksOnPng={allowCropMarksOnPng}
                autoCenter={autoCenter}
                targetPerSheet={targetPerSheet}
                gridCols={multiSheet.gridCols}
                gridRows={multiSheet.gridRows}
                targetSampleSize={targetSampleSize}
                onFilesSelected={handleFilesSelected}
                onSelectEntry={handleSelectEntry}
                onRemoveEntry={handleRemoveEntry}
                onClearAllEntries={handleClearAllEntries}
                onEntryQtyChange={handleEntryQtyChange}
                onSetAllQty={handleSetAllQty}
                onDuplicateEntryQty={handleDuplicateEntryQty}
                onEntryQtyModeChange={handleEntryQtyModeChange}
                onAssumedDpiChange={handleAssumedDpiChange}
                onSizeModeChange={handleSizeModeChange}
                onCustomWChange={handleCustomWChange}
                onCustomHChange={handleCustomHChange}
                onToggleLockRatio={handleToggleLockRatio}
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
                onCropMarksChange={handleCropMarksChange}
                onAutoCenterChange={setAutoCenter}
                onTargetPerSheetChange={(nextTarget) => {
                  setTargetPerSheet(nextTarget);
                  setActiveSheetIndex(0);
                }}
              />
            </div>

            <hr className="hidden lg:block border-slate-200/80 dark:border-slate-800" />

            <div className={mobileTab === 'export' ? 'block space-y-6' : 'hidden lg:block lg:space-y-6'}>
              <CostCalculatorPanel
                sheetCountInput={sheetCountInput}
                pricePerSheetInput={pricePerSheetInput}
                itemsPerSheet={layoutItems.length}
                totalLayoutSheets={multiSheet.totalSheets}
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
                totalSheets={multiSheet.totalSheets}
                maxPerSheet={multiSheet.maxPerSheet}
                activeSheetNumber={safeSheetIndex + 1}
                onOutputFileNameChange={(val) => {
                  setUserEditedFilename(true);
                  setOutputFileName(val);
                }}
                onResetAutoName={handleResetAutoName}
                onPngTransparentChange={setPngTransparent}
                onExportPDF={handleExportPDF}
                onExportPDFMerged={handleExportPDFMerged}
                onExportPNG={handleExportPNG}
                onExportPNGSingle={handleExportPNGSingle}
              />
            </div>
          </div>
        </aside>

        <PreviewWorkspace
          visible={mobileTab === 'preview'}
          isDark={isDark}
          fileCount={entries.length}
          sourcesByFileId={sourcesByFileId}
          fileTypesByFileId={fileTypesByFileId}
          sheets={multiSheet.sheets}
          activeSheetIndex={safeSheetIndex}
          totalPlacedAllSheets={multiSheet.totalPlaced}
          maxPerSheet={multiSheet.maxPerSheet}
          items={layoutItems}
          mediaW={mediaW}
          mediaH={mediaH}
          margin={margin}
          activeFileSummary={activeFileSummary}
          unplacedCount={multiSheet.unplacedCount}
          totalRequested={multiSheet.totalRequested}
          pngTransparent={pngTransparent}
          cropMarks={cropMarks}
          allowCropMarksOnPng={allowCropMarksOnPng}
          zoom={zoom}
          targetPerSheet={targetPerSheet}
          gridCols={multiSheet.gridCols}
          gridRows={multiSheet.gridRows}
          stats={stats}
          onSelectSheet={setActiveSheetIndex}
          onFitToOneSheet={handleFitToOneSheet}
          onToggleTransparent={() => setPngTransparent((prev) => !prev)}
          onToggleCropMarks={() => handleCropMarksChange(!cropMarks)}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
        />
      </main>

      <MobileBottomNav
        activeTab={mobileTab}
        itemCount={multiSheet.totalPlaced}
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
          <div className="bg-slate-900 dark:bg-slate-800 text-white border border-slate-800 dark:border-slate-700 px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs sm:text-sm font-medium max-w-sm overflow-hidden">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
