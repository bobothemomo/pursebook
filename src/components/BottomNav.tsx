import React from 'react';
import { CreditCard, House, List, PieChart, Plus } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { tt } from '../i18n/text';

export type ActiveTab = 'home' | 'add' | 'cards' | 'investments' | 'reports' | 'history' | 'categories';

interface BottomNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onNavigate }) => {
  const { t: i18n } = useI18n();

  const tab = (id: ActiveTab, label: string, Icon: React.ElementType) => {
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onNavigate(id)}
        aria-current={active ? 'page' : undefined}
        className={`flex-1 h-14 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
          active ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-gray-500 dark:text-slate-400 font-medium'
        }`}
      >
        <Icon className="w-6 h-6" strokeWidth={active ? 2.4 : 1.8} />
        <span className="text-xs">{label}</span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 max-w-md mx-auto bg-white dark:bg-slate-850 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] flex items-center">
      {tab('home', tt('Home'), House)}
      {tab('history', i18n.navHistory, List)}
      <div className="flex-1 flex justify-center">
        <button
          type="button"
          onClick={() => onNavigate('add')}
          aria-label={i18n.navQuickAdd}
          className="w-15 h-13 rounded-[1.25rem] bg-coin text-gray-950 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <Plus className="w-7 h-7" strokeWidth={2.6} />
        </button>
      </div>
      {tab('reports', i18n.navReports, PieChart)}
      {tab('cards', i18n.navCards, CreditCard)}
    </nav>
  );
};
