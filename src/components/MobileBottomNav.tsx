import { Download, Eye, SlidersHorizontal } from 'lucide-react';
import type { MobileTab } from '../types/layout';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  itemCount: number;
  onSelectTab: (tab: MobileTab) => void;
}

export function MobileBottomNav({
  activeTab,
  itemCount,
  onSelectTab,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama mobile"
      className="lg:hidden bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 z-30 safe-bottom transition-colors"
    >
      <div className="grid grid-cols-3 h-14">
        <button
          type="button"
          aria-current={activeTab === 'settings' ? 'page' : undefined}
          onClick={() => onSelectTab('settings')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
            activeTab === 'settings'
              ? 'text-brand-700 dark:text-blue-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
          <span className="whitespace-nowrap">Pengaturan</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'preview' ? 'page' : undefined}
          onClick={() => onSelectTab('preview')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
            activeTab === 'preview'
              ? 'text-brand-700 dark:text-blue-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          <Eye className="w-5 h-5" aria-hidden="true" />
          <span className="whitespace-nowrap tabular-nums">
            {itemCount > 0 ? `Pratinjau (${itemCount})` : 'Pratinjau'}
          </span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'export' ? 'page' : undefined}
          onClick={() => onSelectTab('export')}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
            activeTab === 'export'
              ? 'text-brand-700 dark:text-blue-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          <span className="whitespace-nowrap">Biaya &amp; Ekspor</span>
        </button>
      </div>
    </nav>
  );
}
