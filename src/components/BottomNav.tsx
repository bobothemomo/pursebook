import React, { useRef } from 'react';
import { Zap, CreditCard, PieChart, Settings, Mic } from 'lucide-react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';

export type ActiveTab = 'add' | 'cards' | 'investments' | 'reports' | 'history' | 'categories';

interface BottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isScrolledOnAdd?: boolean;
  onVoiceTrigger?: () => void;
  onQuickAddDoubleClick?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  setActiveTab,
  isScrolledOnAdd = false,
  onVoiceTrigger,
  onQuickAddDoubleClick,
}) => {
  const { t: i18n } = useI18n();
  const clickCountRef = useRef<number>(0);
  const clickTimerRef = useRef<any>(null);

  // After scrolling, the Quick Add button turns into the microphone button
  const isMicMode = activeTab === 'add' && isScrolledOnAdd;

  const tabs = [
    {
      id: 'add',
      label: i18n.navQuickAdd,
      icon: isMicMode ? Mic : Zap,
      isAccent: true,
    },
    { id: 'cards', label: i18n.navCards, icon: CreditCard },
    { id: 'reports', label: i18n.navReports, icon: PieChart },
    { id: 'categories', label: i18n.navCategories, icon: Settings },
  ];

  const handleAccentClick = (e: React.MouseEvent) => {
    e.preventDefault();
    clickCountRef.current += 1;

    if (clickCountRef.current === 1) {
      clickTimerRef.current = setTimeout(() => {
        // Single tap: opens the tab, or starts voice input when scrolled. Never opens the keyboard.
        clickCountRef.current = 0;
        if (isMicMode) {
          onVoiceTrigger?.();
        } else {
          setActiveTab('add');
        }
      }, 250);
    } else if (clickCountRef.current >= 2) {
      // Double tap: opens the keyboard
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      clickCountRef.current = 0;
      if (activeTab !== 'add') {
        setActiveTab('add');
      }
      onQuickAddDoubleClick?.();
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-gray-100 dark:border-slate-800 px-1 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] max-w-md mx-auto shadow-sm transition-colors">
      <div className="flex items-center justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          if (tab.isAccent) {
            return (
              <button
                key={tab.id}
                onClick={handleAccentClick}
                className={`relative flex flex-col items-center justify-center -mt-5 transition-transform active:scale-95 cursor-pointer ${
                  isActive ? 'scale-105' : ''
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center shadow-md transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white ring-4 ring-blue-500/20 shadow-blue-400 dark:shadow-blue-900'
                      : 'bg-blue-600 text-white shadow-blue-200 dark:shadow-blue-950'
                  }`}
                >
                  {isMicMode ? (
                    <Mic className="w-6 h-6 stroke-[2.2] fill-none text-white" />
                  ) : (
                    <Zap className="w-6 h-6 fill-current text-white" />
                  )}
                </div>
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-1">
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition-all cursor-pointer ${
                isActive ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-400 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] tracking-tight font-medium">{tab.label}</span>

              {isActive && (
                <motion.span
                  layoutId="activeTabIndicator"
                  className="absolute bottom-0 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
