import { Calculator, Minus, Plus } from 'lucide-react';
import { formatRupiah, type PrintCostEstimate } from '../utils/layoutEngine';

interface CostCalculatorPanelProps {
  sheetCountInput: string;
  pricePerSheetInput: string;
  itemsPerSheet: number;
  totalLayoutSheets: number;
  estimate: PrintCostEstimate;
  onSheetCountChange: (val: string) => void;
  onPricePerSheetChange: (val: string) => void;
  onStepSheets: (delta: number) => void;
}

export function CostCalculatorPanel({
  sheetCountInput,
  pricePerSheetInput,
  itemsPerSheet,
  totalLayoutSheets,
  estimate,
  onSheetCountChange,
  onPricePerSheetChange,
  onStepSheets,
}: CostCalculatorPanelProps) {
  return (
    <section className="space-y-3.5" aria-labelledby="section-cost-heading">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-brand-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
          <h2 id="section-cost-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            04. Estimasi Biaya Cetak
          </h2>
        </div>
        {itemsPerSheet > 0 && (
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {totalLayoutSheets > 1
              ? `Auto ${totalLayoutSheets} lembar`
              : `${itemsPerSheet} pcs / lembar`}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="sheetCountInput" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Jumlah Lembar
          </label>
          <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:border-brand-600 dark:focus-within:border-blue-500">
            <button
              type="button"
              onClick={() => onStepSheets(-1)}
              disabled={estimate.sheets <= 1}
              aria-label="Kurangi jumlah lembar"
              className="w-9 min-h-[42px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <input
              id="sheetCountInput"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={sheetCountInput}
              onChange={(e) => onSheetCountChange(e.target.value)}
              className="w-full min-h-[42px] px-1 bg-transparent text-center text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => onStepSheets(1)}
              aria-label="Tambah jumlah lembar"
              className="w-9 min-h-[42px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="pricePerSheetInput"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
          >
            Harga / Lembar (Rp)
          </label>
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="absolute left-3 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 select-none"
            >
              Rp
            </span>
            <input
              id="pricePerSheetInput"
              type="number"
              min="0"
              step="500"
              inputMode="numeric"
              value={pricePerSheetInput}
              onChange={(e) => onPricePerSheetChange(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:border-brand-600 dark:focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Ringkasan Biaya */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 divide-y divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        <div className="px-3.5 py-3 bg-brand-50/50 dark:bg-blue-950/35 flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-brand-700 dark:text-blue-300">Total Estimasi Biaya</p>
            <p className="text-xs font-mono tabular-nums text-brand-700/75 dark:text-blue-300/80 mt-0.5">
              {estimate.sheets} lembar × {formatRupiah(estimate.pricePerSheet)}
            </p>
          </div>
          <p
            data-testid="cost-total"
            className="text-lg font-bold font-mono tabular-nums text-brand-700 dark:text-blue-300 whitespace-nowrap"
          >
            {formatRupiah(estimate.totalCost)}
          </p>
        </div>

        <div className="grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-slate-800">
          <div className="px-3.5 py-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Hasil Jadi</p>
            <p
              data-testid="cost-total-pcs"
              className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5"
            >
              {estimate.totalPcs > 0 ? `${estimate.totalPcs} pcs` : '—'}
            </p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Biaya per Pcs</p>
            <p
              data-testid="cost-per-pcs"
              className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5"
            >
              {estimate.costPerPcs !== null ? formatRupiah(estimate.costPerPcs) : '—'}
            </p>
          </div>
        </div>
      </div>

      {itemsPerSheet === 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Muat file desain untuk menghitung total hasil jadi dan biaya satuan per pcs.
        </p>
      )}
    </section>
  );
}
