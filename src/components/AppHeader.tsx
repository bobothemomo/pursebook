import React from 'react';
import { ArrowLeft, Settings } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale, tt } from '../i18n/text';
import type { ActiveTab } from './BottomNav';
import { PurseMark } from './Purse';

interface AppHeaderProps {
  activeTab: ActiveTab;
  onBack: () => void;
  onOpenSettings: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ activeTab, onBack, onOpenSettings }) => {
  const { t: i18n } = useI18n();
  const titles: Partial<Record<ActiveTab, string>> = {
    history: i18n.navHistory,
    reports: i18n.navReports,
    cards: tt('Cards and cash'),
    investments: i18n.investments,
    categories: i18n.navCategories,
  };
  const isRoot = !['investments', 'categories'].includes(activeTab);
  const month = new Date().toLocaleDateString(dateLocale(), { month: 'long' });

  return (
    <header className="sticky top-0 z-20 bg-gray-100 dark:bg-slate-950 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 flex items-center gap-2.5 min-h-15">
      {activeTab === 'home' ? (
        <PurseMark className="w-9 h-9 shrink-0" body="var(--mark)" />
      ) : (
        !isRoot && (
          <button type="button" onClick={onBack} aria-label={i18n.goBack} className="w-11 h-11 -ml-2.5 flex items-center justify-center rounded-full cursor-pointer active:bg-gray-200 dark:active:bg-slate-800">
            <ArrowLeft className="w-6 h-6" />
          </button>
        )
      )}
      <h1 className="flex-1 text-2xl font-semibold truncate">
        {activeTab === 'home' ? month.charAt(0).toLocaleUpperCase(dateLocale()) + month.slice(1) : titles[activeTab]}
      </h1>
      {activeTab !== 'categories' && (
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={i18n.navCategories}
          className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full cursor-pointer active:bg-gray-200 dark:active:bg-slate-800"
        >
          <Settings className="w-6 h-6" strokeWidth={1.8} />
        </button>
      )}
    </header>
  );
};
