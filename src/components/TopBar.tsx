import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { WorkspaceTab } from '../types/classroom';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'books', label: 'السبورة والكتب' },
  { id: 'schedule', label: 'جدول الدروس' },
  { id: 'students', label: 'الطلبة والحضور' },
  { id: 'seating', label: 'أماكن الجلوس' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  isFullscreen,
  onToggleFullscreen,
}) => {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Zone 1: Single-line Brand Title */}
      <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white">
        السبورة الذكية
      </span>

      {/* Zone 2: 5 Clean Single-Line Navigation Links */}
      <nav aria-label="التنقل الرئيسي" className="flex items-center gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                isActive
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-teal-700 dark:bg-teal-400" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 Primary Action */}
      <button
        type="button"
        onClick={onToggleFullscreen}
        className="flex min-h-[38px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        <span>{isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}</span>
      </button>
    </header>
  );
};
