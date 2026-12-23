import { tt } from '../i18n/text';
import React,{ useState } from 'react';
import { Category, Transaction, PurseColor } from '../types';
import { CategoryIcon, Coin, AVAILABLE_ICONS } from './CategoryIcon';
import { useBackHandler } from '../utils/backButton';
import { Plus, Trash2, X, Edit2, ChevronUp, ChevronDown, Check, ChevronRight, ChevronLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { PURSE_COLORS } from '../utils/storage';
import { PurseMark } from './Purse';
import { SUPPORTED_LANGUAGES, SUPPORTED_CURRENCIES, LanguageCode } from '../i18n/translations';
import {
  loadNotificationSettings,
  saveNotificationSettings,
  NotificationSettings,
  loadAutoSaveSettings,
  saveAutoSaveSettings,
  AutoSaveSettings,
  loadAppsScriptUrl,
} from '../utils/storage';
import { requestNotificationPermission, sendTestNotification, syncNotificationSchedule } from '../utils/notifications';

interface CategoriesViewProps {
  categories: Category[];
  transactions: Transaction[];
  onAddCategory: (category: Omit<Category, 'id' | 'isCustom'>) => void;
  onUpdateCategory: (category: Category) => void;
  onReorderCategories: (newCategories: Category[]) => void;
  onDeleteCategoryWithOptions: (
    categoryId: string,
    action: 'reassign_diger' | 'reassign_custom' | 'purge_all',
    targetCatId?: string
  ) => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  purse: PurseColor;
  onChangePurse: (purse: PurseColor) => void;
  onOpenBudget: () => void;
  onOpenRecurring: () => void;
}

const COLOR_PALETTE = [
  '#c8502b', '#cf4460', '#b03a78', '#7d2e46', '#7a4fa3', '#5f4b9b', '#4b5bb5', '#2f6fa8',
  '#2b7f9e', '#1d8a85', '#1c7a48', '#4c8a3a', '#a8780f', '#8a5a35', '#3f6c7c', '#6f6577',
];

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  transactions,
  onAddCategory,
  onUpdateCategory,
  onReorderCategories,
  onDeleteCategoryWithOptions,
  isDarkMode,
  onToggleTheme,
  purse,
  onChangePurse,
  onOpenBudget,
  onOpenRecurring,
}) => {
  const { t: i18n, formatCurrency, lang, setLang, currency, setCurrency } = useI18n();
  // Add modal state
  const [showCategoriesModal, setShowCategoriesModal] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [selectedIcon, setSelectedIcon] = useState<string>('Sparkles');
  const [selectedColor, setSelectedColor] = useState<string>(COLOR_PALETTE[0]);

  // Notifications state
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => loadNotificationSettings());
  
  // Auto Save state
  const [autoSaveSettings, setAutoSaveSettings] = useState<AutoSaveSettings>(() => loadAutoSaveSettings());

  // Edit modal state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editIcon, setEditIcon] = useState<string>('');
  const [editColor, setEditColor] = useState<string>('');

  // Delete modal state
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [deleteMode, setDeleteMode] = useState<'menu' | 'select_target' | 'confirm_purge'>('menu');
  const [selectedTargetCatId, setSelectedTargetCatId] = useState<string>('');

  useBackHandler(() => {
    if (categoryToDelete) {
      setCategoryToDelete(null);
      return;
    }
    if (editingCategory) {
      setEditingCategory(null);
      return;
    }
    if (showAddModal) {
      setShowAddModal(false);
      return;
    }
    if (showPrivacyModal) {
      setShowPrivacyModal(false);
      return;
    }
    if (showTermsModal) {
      setShowTermsModal(false);
      return;
    }
    if (showCategoriesModal) {
      setShowCategoriesModal(false);
      return;
    }
  }, Boolean(categoryToDelete || editingCategory || showAddModal || showPrivacyModal || showTermsModal || showCategoriesModal), 15);

  // Calculate total spent and transaction count per category
  const categoryTotals: Record<string, { total: number; count: number }> = {};
  transactions.forEach((t) => {
    if (t.type === 'expense') {
      if (!categoryTotals[t.categoryId]) {
        categoryTotals[t.categoryId] = { total: 0, count: 0 };
      }
      categoryTotals[t.categoryId].total += Number(t.amount);
      categoryTotals[t.categoryId].count += 1;
    }
  });

  // Handle Add Submit
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    onAddCategory({
      name: newCatName.trim(),
      icon: selectedIcon,
      color: selectedColor,
    });

    setNewCatName('');
    setShowAddModal(false);
  };

  // Open Edit Modal
  const handleStartEdit = (cat: Category) => {
    setEditingCategory(cat);
    setEditName(cat.name);
    setEditIcon(cat.icon);
    setEditColor(cat.color);
  };

  // Save Edited Category
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editName.trim()) return;

    onUpdateCategory({
      ...editingCategory,
      name: editName.trim(),
      icon: editIcon,
      color: editColor,
    });

    setEditingCategory(null);
  };

  // Move Category Up
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const newCats = [...categories];
    const temp = newCats[index - 1];
    newCats[index - 1] = newCats[index];
    newCats[index] = temp;
    onReorderCategories(newCats);
  };

  // Move Category Down
  const handleMoveDown = (index: number) => {
    if (index >= categories.length - 1) return;
    const newCats = [...categories];
    const temp = newCats[index + 1];
    newCats[index + 1] = newCats[index];
    newCats[index] = temp;
    onReorderCategories(newCats);
  };

  // Start Delete Flow
  const handleClickDelete = (cat: Category) => {
    if (cat.id === 'cat-other') return; // Cannot delete other category

    const info = categoryTotals[cat.id];
    if (info && info.count > 0) {
      setCategoryToDelete(cat);
      setDeleteMode('menu');
      // Set default target category (other than this one)
      const otherCat = categories.find((c) => c.id !== cat.id);
      if (otherCat) setSelectedTargetCatId(otherCat.id);
    } else {
      // 0 transactions -> directly delete
      onDeleteCategoryWithOptions(cat.id, 'reassign_diger');
    }
  };

  // Option 1: Reassign to Other and delete
  const handleExecuteReassignDiger = () => {
    if (!categoryToDelete) return;
    onDeleteCategoryWithOptions(categoryToDelete.id, 'reassign_diger');
    setCategoryToDelete(null);
  };

  // Option 2: Reassign to user-selected category and delete
  const handleExecuteReassignCustom = () => {
    if (!categoryToDelete || !selectedTargetCatId) return;
    onDeleteCategoryWithOptions(categoryToDelete.id, 'reassign_custom', selectedTargetCatId);
    setCategoryToDelete(null);
  };

  // Option 3: Confirmed purge all transactions and delete
  const handleExecutePurgeAll = () => {
    if (!categoryToDelete) return;
    onDeleteCategoryWithOptions(categoryToDelete.id, 'purge_all');
    setCategoryToDelete(null);
  };

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setLang(e.target.value as LanguageCode);
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = SUPPORTED_CURRENCIES.find(c => c.code === e.target.value);
    if (selected) {
      setCurrency(selected);
    }
  };

  const handleUpdateNotificationSettings = async (updates: Partial<NotificationSettings>) => {
    const newSettings = { ...notificationSettings, ...updates };
    
    // If enabling notifications, request permission first
    if (updates.enabled === true) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        alert(i18n.browserPermissionRequired);
        const reverted = { ...newSettings, enabled: false };
        setNotificationSettings(reverted);
        saveNotificationSettings(reverted);
        await syncNotificationSchedule(reverted, i18n);
        return;
      }
      
      setNotificationSettings(newSettings);
      saveNotificationSettings(newSettings);
      await syncNotificationSchedule(newSettings, i18n);
      
      // Fire a test notification immediately so the user can see it works
      await sendTestNotification(i18n.notificationTestTitle, i18n.notificationTestBody);
      return;
    }
    
    setNotificationSettings(newSettings);
    saveNotificationSettings(newSettings);
    await syncNotificationSchedule(newSettings, i18n);
  };

  const handleToggleAutoSave = () => {
    const nextState = !autoSaveSettings.enabled;
    const url = loadAppsScriptUrl().trim();
    if (nextState && (!url || !url.startsWith('https://script.google.com/'))) {
      window.dispatchEvent(new CustomEvent('openSheetsSettings'));
      // Don't enable if no URL
      return;
    }
    
    const newSettings = { ...autoSaveSettings, enabled: nextState };
    setAutoSaveSettings(newSettings);
    saveAutoSaveSettings(newSettings);
  };

  const row = 'w-full min-h-15 flex items-center gap-4 text-left';
  const group = 'bg-white dark:bg-slate-850 rounded-3xl px-4 divide-y divide-gray-100 dark:divide-slate-750';
  const control = 'h-11 rounded-xl bg-gray-100 dark:bg-slate-800 pl-3.5 pr-9 text-[15px] font-medium appearance-none focus:outline-none cursor-pointer';

  const Switch = ({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`w-13 h-8 shrink-0 rounded-full p-1 transition-colors cursor-pointer ${on ? 'bg-blue-600' : 'bg-gray-300 dark:bg-slate-700'}`}
    >
      <span className={`block w-6 h-6 rounded-full transition-transform ${on ? 'translate-x-5 bg-coin' : 'bg-white'}`} />
    </button>
  );

  const Text = ({ title, detail }: { title: string; detail?: string }) => (
    <span className="flex-1 min-w-0 py-2.5">
      <span className="block text-base font-medium">{title}</span>
      {detail && <span className="block text-sm text-gray-500 dark:text-slate-400">{detail}</span>}
    </span>
  );

  const Link = ({ title, detail, onClick }: { title: string; detail?: string; onClick: () => void }) => (
    <button type="button" onClick={onClick} className={`${row} cursor-pointer active:opacity-70`}>
      <Text title={title} detail={detail} />
      <ChevronRight className="w-5 h-5 text-gray-400 dark:text-slate-500 shrink-0" />
    </button>
  );

  const purseNames: Record<PurseColor, string> = { plum: tt('Plum'), pine: tt('Pine'), denim: tt('Denim'), brick: tt('Brick') };

  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-slate-850 rounded-3xl p-4">
        <h2 className="text-base font-medium">{tt('Purse color')}</h2>
        <div className="mt-2 grid grid-cols-4" role="radiogroup">
          {PURSE_COLORS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={purse === id}
              onClick={() => onChangePurse(id)}
              data-swatch={id}
              className={`py-2 rounded-2xl flex flex-col items-center gap-1.5 text-sm cursor-pointer ${purse === id ? 'bg-gray-100 dark:bg-slate-750 font-semibold' : 'text-gray-600 dark:text-slate-300'}`}
            >
              <span className="p-1.5 rounded-2xl dark:bg-slate-200">
                <PurseMark className="w-11 h-11" body="var(--swatch)" clasp={purse === id ? '#ffb81c' : '#c9a55a'} />
              </span>
              {purseNames[id]}
            </button>
          ))}
        </div>
      </section>

      <section className={group}>
        <div className={row}>
          <Text title={tt('Dark mode')} />
          <Switch on={isDarkMode} onChange={onToggleTheme} label={tt('Dark mode')} />
        </div>
        <label className={row}>
          <Text title={i18n.language} />
          <span className="relative">
            <select value={lang} onChange={handleLanguageChange} className={control}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.nativeName}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </span>
        </label>
        <label className={row}>
          <Text title={i18n.currency} />
          <span className="relative">
            <select value={currency.code} onChange={handleCurrencyChange} className={control}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </span>
        </label>
      </section>

      <section className={group}>
        <Link title={tt('Monthly budget')} detail={tt('A limit for the month and for each category')} onClick={onOpenBudget} />
        <Link title={i18n.recurringExpenses} detail={i18n.recurringSubtitle} onClick={onOpenRecurring} />
        <Link title={i18n.categories} detail={`${categories.length} ${i18n.categoriesDefined}`} onClick={() => setShowCategoriesModal(true)} />
      </section>

      <section className={group}>
        <div>
          <div className={row}>
            <Text title={tt('Reminders')} detail={tt('A nudge to enter what you spent')} />
            <Switch on={notificationSettings.enabled} onChange={() => handleUpdateNotificationSettings({ enabled: !notificationSettings.enabled })} label={tt('Reminders')} />
          </div>
          {notificationSettings.enabled && (
            <div className="pb-4 flex flex-wrap gap-2">
              <span className="relative">
                <select
                  value={notificationSettings.frequency}
                  onChange={(e) => handleUpdateNotificationSettings({ frequency: e.target.value as NotificationSettings['frequency'] })}
                  aria-label={i18n.notificationFrequency}
                  className={control}
                >
                  <option value="twice_daily">{i18n.twiceDaily}</option>
                  <option value="daily">{i18n.daily}</option>
                  <option value="weekly">{i18n.weekly}</option>
                  <option value="monthly">{i18n.monthly}</option>
                </select>
                <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </span>
              <input
                type="time"
                value={notificationSettings.time}
                onChange={(e) => handleUpdateNotificationSettings({ time: e.target.value })}
                aria-label={i18n.notificationTime}
                className="h-11 rounded-xl bg-gray-100 dark:bg-slate-800 px-3.5 text-[15px] font-medium focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!(await sendTestNotification(i18n.notificationTestTitle, i18n.notificationTestBody))) alert(i18n.browserPermissionRequired);
                }}
                className="h-11 px-3 text-[15px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
              >
                {tt('Send a test')}
              </button>
            </div>
          )}
        </div>
        <Link title={tt('Backup and export')} detail={tt('A file, a spreadsheet or your Google Sheet')} onClick={() => window.dispatchEvent(new CustomEvent('openBackup'))} />
        <div className={row}>
          <Text
            title={i18n.autoSaveSheets}
            detail={autoSaveSettings.lastAutoSaveDate ? tt('Last backup: {date}', { date: autoSaveSettings.lastAutoSaveDate.split('T')[0] }) : i18n.autoSaveSheetsDesc}
          />
          <Switch on={autoSaveSettings.enabled} onChange={handleToggleAutoSave} label={i18n.autoSaveSheets} />
        </div>
      </section>

      {/* EDIT CATEGORY MODAL (Name, Color, Icon) */}
      <AnimatePresence>
        {editingCategory && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-lg text-gray-900 dark:text-slate-100">{i18n.editCategory}</h3>
                    <p className="text-[13px] text-gray-500 dark:text-slate-400">{i18n.editCategoryDesc}</p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingCategory(null)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                {/* Category Name */}
                <div className="space-y-1">
                  <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                    {i18n.categoryName}
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none font-medium"
                  />
                </div>

                {/* Color Picker */}
                <div className="space-y-1.5">
                  <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                    {i18n.selectColor}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PALETTE.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setEditColor(color)}
                        className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
 editColor === color
 ? 'ring-2 ring-blue-600 scale-110 '
 : 'opacity-80 hover:opacity-100'
 }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                {/* Icon Selection */}
                <div className="space-y-1.5">
                  <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                    {i18n.selectIcon}
                  </label>
                  <div className="grid grid-cols-7 gap-2 bg-gray-50 dark:bg-slate-800 p-3 rounded-2xl border border-gray-200 dark:border-slate-700 max-h-40 overflow-y-auto">
                    {AVAILABLE_ICONS.map((iconName) => (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setEditIcon(iconName)}
                        className={`p-2 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
 editIcon === iconName
 ? 'bg-blue-600 text-white font-semibold scale-105 '
 : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-slate-100 hover:bg-gray-200/60 dark:hover:bg-slate-700'
 }`}
                      >
                        <CategoryIcon name={iconName} size={18} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Save Button */}
                <button
                  type="submit"
                  disabled={!editName.trim()}
                  className={`w-full py-3 px-4 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 transition-all ${
 editName.trim()
 ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer active:scale-98'
 : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-600 cursor-not-allowed'
 }`}
                >
                  <Check className="w-4 h-4" />
                  <span>{i18n.saveChanges}</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3-CHOICE CATEGORY DELETION MODAL */}
      <AnimatePresence>
        {categoryToDelete && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              {/* STAGE 1: Main 3 Choices */}
              {deleteMode === 'menu' && (
                <>
                  <div className="flex items-center gap-3">
                    <div>
                      <h3 className="font-semibold text-lg text-gray-900 dark:text-slate-100">
                        "{categoryToDelete.name}" {i18n.deletingCategory}
                      </h3>
                      <p className="text-[15px] text-gray-500 dark:text-slate-400">
                        {i18n.selectPreference}
                      </p>
                    </div>
                  </div>

                  {/* Summary Box */}
                  <div className="bg-amber-50/80 dark:bg-slate-800/80 border border-gray-200/80 dark:border-slate-700 rounded-2xl p-3 text-[15px] space-y-1">
                    <div className="flex justify-between font-semibold text-gray-800 dark:text-slate-200">
                      <span>{i18n.currentExpenseCount}:</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {categoryTotals[categoryToDelete.id]?.count || 0} {i18n.items}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-gray-800 dark:text-slate-200">
                      <span>{i18n.totalExpenseAmount}:</span>
                      <span className="font-semibold text-gray-900 dark:text-slate-100">
                        {formatCurrency(categoryTotals[categoryToDelete.id]?.total || 0)}
                      </span>
                    </div>
                  </div>

                  {/* 3 Explicit Choices */}
                  <div className="space-y-2.5 pt-1">
                    {/* Choice 1: Reassign to Other */}
                    <button
                      type="button"
                      onClick={handleExecuteReassignDiger}
                      className="w-full p-3.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/80 rounded-2xl text-left transition-all cursor-pointer flex items-center gap-3 active:scale-98"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[15px] text-blue-900 dark:text-blue-200">
                          {i18n.moveToOther}
                        </p>
                        <p className="text-[13px] text-blue-700 dark:text-blue-400">
                          {i18n.moveToOtherDesc}
                        </p>
                      </div>
                    </button>

                    {/* Choice 2: Reassign to Custom Category (Select) */}
                    <button
                      type="button"
                      onClick={() => setDeleteMode('select_target')}
                      className="w-full p-3.5 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800/80 rounded-2xl text-left transition-all cursor-pointer flex items-center gap-3 active:scale-98"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[15px] text-indigo-900 dark:text-indigo-200">
                          {i18n.moveToCustom}
                        </p>
                        <p className="text-[13px] text-indigo-700 dark:text-indigo-400">
                          {i18n.moveToCustomDesc}
                        </p>
                      </div>
                    </button>

                    {/* Choice 3: Purge all transactions with confirmation */}
                    <button
                      type="button"
                      onClick={() => setDeleteMode('confirm_purge')}
                      className="w-full p-3.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 rounded-2xl text-left transition-all cursor-pointer flex items-center gap-3 active:scale-98"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[15px] text-rose-900 dark:text-rose-200">
                          {i18n.deleteAllRecords}
                        </p>
                        <p className="text-[13px] text-rose-700 dark:text-rose-400">
                          {i18n.deleteAllRecordsDesc}
                        </p>
                      </div>
                    </button>

                    {/* Cancel Button */}
                    <button
                      type="button"
                      onClick={() => setCategoryToDelete(null)}
                      className="w-full p-2.5 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 rounded-2xl font-semibold text-[15px] transition-colors cursor-pointer mt-1"
                    >
                      {i18n.cancel}
                    </button>
                  </div>
                </>
              )}

              {/* STAGE 2: Select Target Category for Choice 2 */}
              {deleteMode === 'select_target' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-base text-gray-900 dark:text-slate-100">
                        {i18n.selectTargetCategory}
                      </h3>
                    </div>
                    <button
                      onClick={() => setDeleteMode('menu')}
                      className="text-[15px] text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"
                    >
                      {i18n.goBack}
                    </button>
                  </div>

                  <p className="text-[15px] text-gray-500 dark:text-slate-400">
                    <strong>"{categoryToDelete.name}"</strong> - {categoryTotals[categoryToDelete.id]?.count || 0} {i18n.items}
                  </p>

                  {/* Target Category Picker */}
                  <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                    {categories
                      .filter((c) => c.id !== categoryToDelete.id)
                      .map((cat) => {
                        const isSelected = selectedTargetCatId === cat.id;

                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedTargetCatId(cat.id)}
                            className={`w-full p-2.5 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
 isSelected
 ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 dark:border-indigo-500 font-semibold '
 : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600'
 }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-7 h-7 rounded-xl flex items-center justify-center text-white text-[15px]"
                                style={{ backgroundColor: cat.color }}
                              >
                                <CategoryIcon name={cat.icon} size={14} />
                              </div>
                              <span className="text-[15px] text-gray-800 dark:text-slate-200">{cat.name}</span>
                            </div>

                            {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                          </button>
                        );
                      })}
                  </div>

                  {/* Confirm transfer & delete */}
                  <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={!selectedTargetCatId}
                      onClick={handleExecuteReassignCustom}
                      className="flex-1 py-3 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[15px] rounded-2xl transition-all cursor-pointer"
                    >
                      {i18n.confirmMove}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteMode('menu')}
                      className="py-3 px-4 bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 font-semibold text-[15px] rounded-2xl transition-colors cursor-pointer"
                    >
                      {i18n.goBack}
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: "Emin misiniz?" Warning for Choice 3 */}
              {deleteMode === 'confirm_purge' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-rose-100 dark:border-rose-900/40 pb-3">
                    <div>
                      <h3 className="font-semibold text-lg text-rose-900 dark:text-rose-200">
                        {i18n.areYouSure}
                      </h3>
                      <p className="text-[15px] text-rose-700 dark:text-rose-400">
                        {i18n.confirmDeleteAllWarning}
                      </p>
                    </div>
                  </div>

                  <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl p-4 space-y-2 text-[15px] text-rose-900 dark:text-rose-200 leading-relaxed">
                    <p className="font-semibold">
                      ⚠️ {i18n.asResultOfThis}
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-rose-800 dark:text-rose-300">
                      <li>
                        <strong>"{categoryToDelete.name}"</strong>
                      </li>
                      <li>
                        <strong>{categoryTotals[categoryToDelete.id]?.count || 0} {i18n.items} ({formatCurrency(categoryTotals[categoryToDelete.id]?.total || 0)})</strong>
                      </li>
                      <li>{i18n.confirmDeleteAll}</li>
                    </ul>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleExecutePurgeAll}
                      className="flex-1 py-3 px-3 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[15px] rounded-2xl transition-all cursor-pointer"
                    >
                      {i18n.yesDeleteAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteMode('menu')}
                      className="py-3 px-4 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 font-semibold text-[15px] rounded-2xl transition-colors cursor-pointer"
                    >
                      {i18n.giveUp}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADD CUSTOM CATEGORY MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
          <div className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-lg text-gray-900 dark:text-slate-100">{i18n.addCategoryTitle}</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              {/* Category Name */}
              <div className="space-y-1">
                <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                  {i18n.categoryName}
                </label>
                <input
                  type="text"
                  placeholder={i18n.categoryNamePlaceholder}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none"
                />
              </div>

              {/* Color Picker */}
              <div className="space-y-1.5">
                <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                  {i18n.selectColor}
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PALETTE.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
 selectedColor === color
 ? 'ring-2 ring-blue-600 scale-110 '
 : 'opacity-80 hover:opacity-100'
 }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Icon Selection */}
              <div className="space-y-1.5">
                <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
                  {i18n.selectIcon}
                </label>
                <div className="grid grid-cols-7 gap-2 bg-gray-50 dark:bg-slate-800 p-3 rounded-2xl border border-gray-200 dark:border-slate-700 max-h-40 overflow-y-auto">
                  {AVAILABLE_ICONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setSelectedIcon(iconName)}
                      className={`p-2 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
 selectedIcon === iconName
 ? 'bg-blue-600 text-white font-semibold scale-105 '
 : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-slate-100 hover:bg-gray-200/60 dark:hover:bg-slate-700'
 }`}
                    >
                      <CategoryIcon name={iconName} size={18} />
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={!newCatName.trim()}
                className={`w-full py-3.5 px-4 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 transition-all ${
 newCatName.trim()
 ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
 : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-600 cursor-not-allowed'
 }`}
              >
                <Plus className="w-4 h-4" />
                <span>{i18n.createCategory}</span>
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Footer Links */}
      <div className="pt-6 pb-2 text-center space-y-3">
        <div className="flex items-center justify-center gap-4 text-[13px] font-medium text-gray-500 dark:text-slate-400">
          <button 
            type="button" 
            onClick={() => setShowPrivacyModal(true)}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            {i18n.privacyPolicyBtn}
          </button>
          <span>•</span>
          <button 
            type="button" 
            onClick={() => setShowTermsModal(true)}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            {i18n.termsOfUseBtn}
          </button>
        </div>
      </div>

      {/* PRIVACY POLICY MODAL */}
      <AnimatePresence>
        {showPrivacyModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 flex flex-col"
            >
              <div className="flex items-center justify-between mb-4 shrink-0">
                <h3 className="font-semibold text-lg text-gray-900 dark:text-slate-100">{i18n.privacyTitle}</h3>
                <button
                  onClick={() => setShowPrivacyModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto text-[15px] text-gray-700 dark:text-slate-300 space-y-4 pr-2">
                <p><strong>{i18n.privacyContent1.split(':')[0]}:</strong> {i18n.privacyContent1.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.privacyContent2.split(':')[0]}:</strong> {i18n.privacyContent2.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.privacyContent3.split(':')[0]}:</strong> {i18n.privacyContent3.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.privacyContent4.split(':')[0]}:</strong> {i18n.privacyContent4.split(':').slice(1).join(':').trim()}</p>
                <p className="mt-4 text-[13px] text-gray-500"><em>{i18n.privacyFooter}</em></p>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 shrink-0">
                <button
                  onClick={() => setShowPrivacyModal(false)}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-2xl transition-colors cursor-pointer"
                >
                  {i18n.iUnderstand}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TERMS OF USE MODAL */}
      <AnimatePresence>
        {showTermsModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 flex flex-col"
            >
              <div className="flex items-center justify-between mb-4 shrink-0">
                <h3 className="font-semibold text-lg text-gray-900 dark:text-slate-100">{i18n.termsTitle}</h3>
                <button
                  onClick={() => setShowTermsModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto text-[15px] text-gray-700 dark:text-slate-300 space-y-4 pr-2">
                <p><strong>{i18n.termsContent1.split(':')[0]}:</strong> {i18n.termsContent1.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.termsContent2.split(':')[0]}:</strong> {i18n.termsContent2.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.termsContent3.split(':')[0]}:</strong> {i18n.termsContent3.split(':').slice(1).join(':').trim()}</p>
                <p><strong>{i18n.termsContent4.split(':')[0]}:</strong> {i18n.termsContent4.split(':').slice(1).join(':').trim()}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 shrink-0">
                <button
                  onClick={() => setShowTermsModal(false)}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-2xl transition-colors cursor-pointer"
                >
                  {i18n.iAccept}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FULL SCREEN CATEGORIES MODAL */}
      <AnimatePresence>
        {showCategoriesModal && (
          <div className="fixed inset-0 z-40 max-w-md mx-auto bg-white dark:bg-slate-850 flex flex-col pt-[env(safe-area-inset-top)]">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowCategoriesModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h2 className="font-semibold text-xl text-gray-900 dark:text-slate-100">{i18n.categories}</h2>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[15px] py-2 px-3 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>{i18n.newCategory}</span>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {categories.map((cat, index) => {
                const catInfo = categoryTotals[cat.id] || { total: 0, count: 0 };
                const isDiger = cat.id === 'cat-other';
                const isFirst = index === 0;
                const isLast = index === categories.length - 1;

                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between py-2 gap-2"
                  >
                    {/* Left: Reorder Up/Down buttons */}
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => handleMoveUp(index)}
                        title={i18n.moveUp}
                        className={`p-1 rounded-lg transition-colors ${
 isFirst
 ? 'text-gray-300 dark:text-slate-700 cursor-not-allowed opacity-30'
 : 'text-gray-400 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-blue-600 cursor-pointer active:scale-90'
 }`}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => handleMoveDown(index)}
                        title={i18n.moveDown}
                        className={`p-1 rounded-lg transition-colors ${
 isLast
 ? 'text-gray-300 dark:text-slate-700 cursor-not-allowed opacity-30'
 : 'text-gray-400 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-blue-600 cursor-pointer active:scale-90'
 }`}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Middle: Icon, Name & Spending Info */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Coin icon={cat.icon} color={cat.color} />

                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-base text-gray-900 dark:text-slate-100 truncate">{cat.name}</p>
                          {cat.isCustom && (
                            <span className="text-[13px] bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-semibold px-1.5 py-0.2 rounded-md border border-blue-200 dark:border-blue-800 shrink-0">
                              {i18n.custom}
                            </span>
                          )}
                        </div>
                        <p className="text-[15px] text-gray-500 dark:text-slate-400 font-medium truncate">
                          {formatCurrency(catInfo.total)} · {tt('{n} entries', { n: catInfo.count })}
                        </p>
                      </div>
                    </div>

                    {/* Right: Edit & Delete Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(cat)}
                        title={i18n.editCategoryTooltip}
                        className="text-gray-400 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 p-2 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer active:scale-95"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      {!isDiger ? (
                        <button
                          type="button"
                          onClick={() => handleClickDelete(cat)}
                          title={i18n.deletingCategory}
                          className="text-gray-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer active:scale-95"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-[13px] text-gray-400 dark:text-slate-500 px-1 font-medium">
                          {i18n.fixed}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
