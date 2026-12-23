import { tt } from './i18n/text';
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { executeBackHandler } from './utils/backButton';
import {
  Category,
  CreditCard,
  Transaction,
  RecurringExpense,
  IncomeCategory,
  InvestmentAsset,
  InvestmentTransaction,
  Budget,
  PurseColor,
} from './types';
import {
  loadCategories,
  saveCategories,
  loadCards,
  saveCards,
  loadTransactions,
  saveTransactions,
  resetAllData,
  loadTheme,
  saveTheme,
  loadPurseColor,
  PURSE_COLORS,
  savePurseColor,
  loadBudget,
  saveBudget,
  collectBackup,
  loadNotificationSettings,
  loadAutoSaveSettings,
  saveAutoSaveSettings,
  loadAppsScriptUrl,
  loadRecurringExpenses,
  saveRecurringExpenses,
  loadIncomeCategories,
  saveIncomeCategories,
  loadInvestmentAssets,
  saveInvestmentAssets,
  loadInvestmentTransactions,
  saveInvestmentTransactions,
  calculateInvestmentStats,
  loadInitialCashBalance,
  saveInitialCashBalance,
  calculateLiquidCashBalance,
  checkAndRunAutoLocalBackup,
} from './utils/storage';
import { processRecurringExpenses } from './utils/recurringExpenses';
import { initNotificationChannel, syncNotificationSchedule } from './utils/notifications';
import { Capacitor } from '@capacitor/core';
import { syncCategoriesToWidget, checkAndImportWidgetTransactions, saveFileNative } from './utils/widgetBridge';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CREDIT_CARDS,
  INITIAL_TRANSACTIONS,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_INVESTMENT_ASSETS,
} from './data/initialData';
import { AddEntryView } from './components/AddEntryView';
import { AppHeader } from './components/AppHeader';
import { BackupSheet } from './components/BackupSheet';
import { BudgetSheet } from './components/BudgetSheet';
import { HomeView } from './components/HomeView';
import { RecurringSheet } from './components/RecurringSheet';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { CreditCardsView } from './components/CreditCardsView';
import { CategoriesView } from './components/CategoriesView';
import { ReportsView } from './components/ReportsView';
import { TransactionsView } from './components/TransactionsView';
import { InvestmentsView } from './components/InvestmentsView';
import { Toast, ToastState } from './components/Toast';
import { motion, AnimatePresence } from 'motion/react';
import { crossedBudget, monthTotals } from './utils/budget';
import { transactionsToCsv } from './utils/csv';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useI18n } from './i18n/I18nContext';
import { localizeDefaults } from './i18n/translations';

export default function App() {
  const { t: i18n, lang, currency, formatCurrency } = useI18n();
  const [categories, setCategories] = useState<Category[]>(() => loadCategories());
  const [incomeCategories, setIncomeCategories] = useState<IncomeCategory[]>(() => loadIncomeCategories());
  const [investmentAssets, setInvestmentAssets] = useState<InvestmentAsset[]>(() => loadInvestmentAssets());
  const [investmentTransactions, setInvestmentTransactions] = useState<InvestmentTransaction[]>(() => loadInvestmentTransactions());
  const [cards, setCards] = useState<CreditCard[]>(() => loadCards());
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions());
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>(() => loadRecurringExpenses());
  const [initialCashBalance, setInitialCashBalance] = useState<number>(() => loadInitialCashBalance());
  const [budget, setBudget] = useState<Budget>(() => loadBudget());
  const [purse, setPurse] = useState<PurseColor>(() => loadPurseColor());
  const [showBudget, setShowBudget] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const [editRequest, setEditRequest] = useState<Transaction | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [tabHistory, setTabHistory] = useState<ActiveTab[]>(['home']);
  const activeTabRef = useRef<ActiveTab>(activeTab);
  activeTabRef.current = activeTab;
  const tabHistoryRef = useRef<ActiveTab[]>(tabHistory);
  tabHistoryRef.current = tabHistory;
  const lastBackPressTimeRef = useRef<number>(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => loadTheme() === 'dark');

  // Every tab opens at its top
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  // Navigate between tabs and track navigation history
  const navigateToTab = (targetTab: ActiveTab) => {
    if (targetTab === activeTabRef.current) return;

    if (targetTab === 'home') {
      // Returning to the home screen resets tab history to root
      setTabHistory(['home']);
      tabHistoryRef.current = ['home'];
    } else {
      setTabHistory((prev) => {
        const next = [...prev, targetTab];
        tabHistoryRef.current = next;
        return next;
      });
    }

    setActiveTab(targetTab);
    activeTabRef.current = targetTab;
  };

  // Handle hardware / gesture back navigation
  const handleBackNavigation = () => {
    const currentTab = activeTabRef.current;
    const currentHistory = tabHistoryRef.current;

    if (currentTab !== 'home') {
      // Return to previous tab
      if (currentHistory.length > 1) {
        const nextHistory = currentHistory.slice(0, -1);
        const prevTab = nextHistory[nextHistory.length - 1];
        tabHistoryRef.current = nextHistory;
        setTabHistory(nextHistory);
        setActiveTab(prevTab);
        activeTabRef.current = prevTab;
      } else {
        tabHistoryRef.current = ['home'];
        setTabHistory(['home']);
        setActiveTab('home');
        activeTabRef.current = 'home';
      }
    } else {
      // On the home screen: require 2 back presses within 2 seconds to exit
      const now = Date.now();
      if (now - lastBackPressTimeRef.current < 2000) {
        CapApp.exitApp();
      } else {
        lastBackPressTimeRef.current = now;
        showToast(i18n.pressBackAgainToExit, 'info');
      }
    }
  };

  // Listen to Android hardware / gesture back button
  useEffect(() => {
    let listenerHandle: { remove: () => void } | null = null;

    const setupBackListener = async () => {
      try {
        listenerHandle = await CapApp.addListener('backButton', () => {
          // 1. Check if an active modal or overlay consumes the back button
          const handled = executeBackHandler();
          if (handled) return;

          // 2. Otherwise navigate back or exit if on home
          handleBackNavigation();
        });
      } catch (err) {
        console.warn('Capacitor App backButton listener setup failed:', err);
      }
    };

    setupBackListener();

    return () => {
      if (listenerHandle) {
        listenerHandle.remove();
      }
    };
  }, [i18n]);

  useEffect(() => {
    savePurseColor(purse);
    document.documentElement.dataset.purse = purse;
  }, [purse]);

  // The website around the demo can change the purse color
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && PURSE_COLORS.includes(e.data?.purse)) setPurse(e.data.purse);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    saveBudget(budget);
  }, [budget]);

  // Toggle Dark Mode
  const handleToggleTheme = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      saveTheme(next ? 'dark' : 'light');
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    if (Capacitor.isNativePlatform()) {
      StatusBar.setBackgroundColor({ color: isDarkMode ? '#120c14' : '#ebe5ed' });
      StatusBar.setStyle({ style: isDarkMode ? Style.Dark : Style.Light });
    }
  }, [isDarkMode]);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success', onUndo?: () => void) => {
    setToast({ message, type, id: Date.now(), onUndo });
  };

  // Sync to LocalStorage & Widget
  useEffect(() => {
    saveCategories(categories);
    syncCategoriesToWidget(categories, currency.symbol);
  }, [categories, currency.symbol]);

  useEffect(() => {
    setCategories((prev) => localizeDefaults(prev, lang));
    setIncomeCategories((prev) => localizeDefaults(prev, lang));
    setInvestmentAssets((prev) => localizeDefaults(prev, lang));
  }, [lang]);

  useEffect(() => {
    saveCards(cards);
  }, [cards]);

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveRecurringExpenses(recurringExpenses);
  }, [recurringExpenses]);

  useEffect(() => {
    saveIncomeCategories(incomeCategories);
  }, [incomeCategories]);

  useEffect(() => {
    saveInvestmentAssets(investmentAssets);
  }, [investmentAssets]);

  useEffect(() => {
    saveInvestmentTransactions(investmentTransactions);
  }, [investmentTransactions]);

  // Auto Save to Sheets (Once a day)
  useEffect(() => {
    const checkAutoSave = async () => {
      const autoSave = loadAutoSaveSettings();
      if (!autoSave.enabled || !navigator.onLine) return;

      const url = loadAppsScriptUrl().trim();
      if (!url || !url.startsWith('https://script.google.com/')) return;

      const today = new Date().toISOString().slice(0, 10);
      if (autoSave.lastAutoSaveDate === today) return;

      try {
        const backupObj = collectBackup();

        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: {
            'Content-Type': 'text/plain',
          },
          body: JSON.stringify(backupObj),
        });

        saveAutoSaveSettings({ ...autoSave, lastAutoSaveDate: today });
        console.log('Auto save to sheets successful.');
      } catch (err) {
        console.error('Auto save failed:', err);
      }
    };

    checkAutoSave();
  }, []);

  // 3-Day Periodic Local Backup Snapshot (Offline Point-in-time Recovery)
  useEffect(() => {
    try {
      const snap = checkAndRunAutoLocalBackup();
      if (snap) {
        console.log('[Local Backup] 3-Day periodic auto backup snapshot created:', snap.id);
      }
    } catch (err) {
      console.warn('[Local Backup] Auto snapshot check failed:', err);
    }
  }, []);

  // Initialize and synchronize OS-level Local Notifications
  useEffect(() => {
    const initNotifications = async () => {
      await initNotificationChannel();
      const settings = loadNotificationSettings();
      if (settings.enabled) {
        await syncNotificationSchedule(settings, i18n);
      }
    };
    initNotifications();
  }, [i18n]);

  // The widget import runs from a listener set up once, so it reads the current data from here
  const current = useRef({ transactions, budget, categories });
  current.current = { transactions, budget, categories };

  // Handlers
  const handleAddTransaction = (txData: Omit<Transaction, 'id' | 'createdAt'>) => {
    const newTx: Transaction = {
      ...txData,
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString(),
    };
    setTransactions((prev) => [newTx, ...prev]);
    const undo = () => setTransactions((prev) => prev.filter((t) => t.id !== newTx.id));

    const warning = crossedBudget(current.current.budget, current.current.transactions, newTx);
    if (warning) {
      const name = current.current.categories.find((c) => c.id === warning.categoryId)?.name;
      const text = warning.over
        ? name ? tt('{name} is over its limit', { name }) : tt('You are over this month\'s budget')
        : name ? tt('{name}: 80% of the limit is used', { name }) : tt('80% of this month\'s budget is used');
      showToast(text, 'info', undo);
    } else if (txData.type === 'card_payment') {
      showToast(i18n.toastCardPaymentAdded, 'success');
    } else if (txData.type === 'income') {
      showToast(tt('{amount} added', { amount: formatCurrency(newTx.amount) }), 'success', undo);
    } else if (txData.type === 'investment_deposit') {
      showToast(i18n.toastInvestDepositSuccess, 'success');
    } else if (txData.type === 'investment_withdraw') {
      showToast(i18n.toastInvestWithdrawSuccess, 'success');
    } else {
      showToast(tt('{amount} added', { amount: formatCurrency(newTx.amount) }), 'success', undo);
    }
  };

  // Check and import pending transactions from home screen widget on mount and resume
  useEffect(() => {
    const checkWidget = () => {
      checkAndImportWidgetTransactions(handleAddTransaction, showToast);
    };

    checkWidget();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkWidget();
      }
    };

    window.addEventListener('focus', checkWidget);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', checkWidget);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Auto-process recurring card expenses
  useEffect(() => {
    const checkRecurring = () => {
      const { newTransactions, updatedRecurringExpenses } = processRecurringExpenses(
        recurringExpenses,
        cards
      );

      if (newTransactions.length > 0) {
        const preparedTxs: Transaction[] = newTransactions.map((t) => ({
          ...t,
          id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          createdAt: new Date().toISOString(),
        }));

        setTransactions((prev) => [...preparedTxs, ...prev]);
        setRecurringExpenses(updatedRecurringExpenses);
        saveRecurringExpenses(updatedRecurringExpenses);

        showToast(`${newTransactions.length} ${i18n.toastRecurringProcessed}`, 'info');
      }
    };

    checkRecurring();
    window.addEventListener('focus', checkRecurring);
    return () => window.removeEventListener('focus', checkRecurring);
  }, [cards, recurringExpenses, i18n]);

  const handleAddRecurringExpense = (expData: Omit<RecurringExpense, 'id' | 'createdAt'>) => {
    const newExp: RecurringExpense = {
      ...expData,
      id: `rec-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString(),
    };
    setRecurringExpenses((prev) => [...prev, newExp]);
    showToast(i18n.toastRecurringAdded, 'success');
  };

  const handleUpdateRecurringExpense = (updatedExp: RecurringExpense) => {
    setRecurringExpenses((prev) =>
      prev.map((e) => (e.id === updatedExp.id ? updatedExp : e))
    );
    showToast(i18n.toastRecurringUpdated, 'success');
  };

  const handleDeleteRecurringExpense = (id: string) => {
    const removed = recurringExpenses.find((e) => e.id === id);
    setRecurringExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast(i18n.toastRecurringDeleted, 'info', () => removed && setRecurringExpenses((prev) => [...prev, removed]));
  };

  const handleDeleteTransaction = (id: string) => {
    const removed = transactions.find((t) => t.id === id);
    if (!removed) return;
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    showToast(tt('Entry deleted'), 'info', () => setTransactions((prev) => [removed, ...prev]));
  };

  const handleUpdateTransaction = (updatedTx: Transaction) => {
    setTransactions((prev) =>
      prev.map((t) => (t.id === updatedTx.id ? updatedTx : t))
    );
    showToast(i18n.toastExpenseUpdated, 'success');
  };

  const handleBatchUpdateTransactions = (updater: (prev: Transaction[]) => Transaction[]) => {
    setTransactions((prev) => updater(prev));
    showToast(tt('Installment plan updated'), 'success');
  };

  const handleAddCategory = (catData: Omit<Category, 'id' | 'isCustom'>) => {
    const newCat: Category = {
      ...catData,
      id: `cat-custom-${Date.now()}`,
      isCustom: true,
    };
    setCategories((prev) => [...prev, newCat]);
    showToast(`"${catData.name}" ${i18n.toastCategoryCreated}`, 'success');
  };

  const handleUpdateCategory = (updatedCat: Category) => {
    setCategories((prev) => prev.map((c) => (c.id === updatedCat.id ? updatedCat : c)));
    showToast(`"${updatedCat.name}" ${i18n.toastCategoryUpdated}`, 'success');
  };

  const handleReorderCategories = (newCategories: Category[]) => {
    setCategories(newCategories);
  };

  const handleDeleteCategoryWithOptions = (
    catId: string,
    action: 'reassign_diger' | 'reassign_custom' | 'purge_all',
    targetCatId?: string
  ) => {
    if (catId === 'cat-other') {
      showToast(i18n.toastCannotDeleteOther, 'error');
      return;
    }

    const catToDelete = categories.find((c) => c.id === catId);
    const catName = catToDelete ? catToDelete.name : tt('Category');

    setCategories((prev) => prev.filter((c) => c.id !== catId));

    if (action === 'purge_all') {
      setTransactions((prev) => prev.filter((t) => t.categoryId !== catId));
      showToast(`"${catName}" ${i18n.toastCategoryDeletedPurge}`, 'info');
    } else if (action === 'reassign_custom' && targetCatId) {
      setTransactions((prev) =>
        prev.map((t) => (t.categoryId === catId ? { ...t, categoryId: targetCatId } : t))
      );
      showToast(`"${catName}" ${i18n.toastCategoryDeletedTarget}`, 'success');
    } else {
      // reassign_diger
      setTransactions((prev) =>
        prev.map((t) => (t.categoryId === catId ? { ...t, categoryId: 'cat-other' } : t))
      );
      showToast(`"${catName}" ${i18n.toastCategoryDeletedOther}`, 'info');
    }
  };

  const handleAddCard = (cardData: Omit<CreditCard, 'id'>) => {
    const newCard: CreditCard = {
      ...cardData,
      id: `card-${Date.now()}`,
    };
    setCards((prev) => [...prev, newCard]);
    showToast(i18n.toastNewCardAdded, 'success');
  };

  const handleDeleteCard = (cardId: string, action: 'keep_records' | 'delete_all') => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    if (action === 'delete_all') {
      setTransactions((prev) => prev.filter((t) => t.creditCardId !== cardId));
      showToast(i18n.toastCardDeletedAll, 'info');
    } else {
      showToast(i18n.toastCardDeleted, 'info');
    }
  };

  // Update an existing credit card
  const handleUpdateCard = (updatedCard: CreditCard) => {
    setCards((prev) => prev.map((c) => (c.id === updatedCard.id ? updatedCard : c)));
    showToast(i18n.toastCardUpdated, 'success');
  };

  // Investment Asset Handlers
  const handleAddInvestmentAsset = (assetData: Omit<InvestmentAsset, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newAsset: InvestmentAsset = {
      ...assetData,
      id: `inv-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setInvestmentAssets((prev) => [...prev, newAsset]);
    showToast(`"${assetData.name}" ${i18n.toastAssetAdded}`, 'success');
  };

  const handleUpdateInvestmentAsset = (updatedAsset: InvestmentAsset) => {
    setInvestmentAssets((prev) => prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a)));
    showToast(`"${updatedAsset.name}" ${i18n.toastAssetUpdated}`, 'success');
  };

  const handleDeleteInvestmentAsset = (id: string) => {
    setInvestmentAssets((prev) => prev.filter((a) => a.id !== id));
    showToast(i18n.toastAssetDeleted, 'info');
  };

  // Export / Import Data (Android & Mobile Web Compatible)
  const handleExportData = async () => {
    const backupObj = collectBackup();
    const jsonStr = JSON.stringify(backupObj, null, 2);
    const fileName = `pursebook-backup-${new Date().toISOString().slice(0, 10)}.json`;

    if (Capacitor.isNativePlatform()) {
      try {
        if (await saveFileNative(fileName, jsonStr)) showToast(i18n.backupSaved, 'success');
      } catch (err) {
        console.error('Native backup save failed:', err);
        showToast(i18n.backupSaveFailed, 'error');
      }
      return;
    }

    // 1. Try Native Web Share API (Opens Android share sheet: save to files, drive, notes, etc.)
    try {
      const file = new File([jsonStr], fileName, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: i18n.backupData,
          text: i18n.backupDataDesc,
        });
        showToast(i18n.toastBackupShared, 'success');
        return;
      }
    } catch (err) {
      console.log('Share canceled or not supported:', err);
    }

    // 2. Data URI fallback download
    try {
      const dataStr = 'data:application/json;charset=utf-8,' + encodeURIComponent(jsonStr);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (e) {
      console.error('Data URI download failed:', e);
    }

    // 3. Copy JSON string to clipboard as automatic fallback
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(jsonStr);
        showToast(i18n.toastBackupClipboard, 'success');
        return;
      }
    } catch (e) {
      // ignore
    }

    showToast(i18n.toastBackupDownloaded, 'success');
  };

  const handleExportCsv = async () => {
    const csv = transactionsToCsv(transactions, { categories, incomeCategories, investmentAssets, cards }, currency.code, {
      header: [tt('Date'), i18n.notificationTime, tt('Type'), i18n.category, i18n.amount, i18n.currency, i18n.paymentSource, i18n.note],
      types: {
        expense: i18n.expense,
        income: i18n.income,
        card_payment: i18n.cardPayment,
        investment_deposit: i18n.investCash,
        investment_withdraw: i18n.withdrawCashTitle,
      },
      cash: i18n.cashBank,
    });
    const fileName = `pursebook-${new Date().toISOString().slice(0, 10)}.csv`;
    try {
      if (Capacitor.isNativePlatform()) {
        if (await saveFileNative(fileName, csv, 'text/csv')) showToast(tt('Spreadsheet saved'), 'success');
        return;
      }
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(tt('Spreadsheet saved'), 'success');
    } catch (err) {
      console.error('CSV export failed:', err);
      showToast(i18n.backupSaveFailed, 'error');
    }
  };

  const handleImportData = (jsonString: string) => {
    const parsed = JSON.parse(jsonString);
    if (parsed.categories && Array.isArray(parsed.categories)) {
      setCategories(parsed.categories);
    }
    if (parsed.incomeCategories && Array.isArray(parsed.incomeCategories)) {
      setIncomeCategories(parsed.incomeCategories);
    }
    if (parsed.investmentAssets && Array.isArray(parsed.investmentAssets)) {
      setInvestmentAssets(parsed.investmentAssets);
    }
    if (parsed.investmentTransactions && Array.isArray(parsed.investmentTransactions)) {
      setInvestmentTransactions(parsed.investmentTransactions);
    }
    if (parsed.cards && Array.isArray(parsed.cards)) {
      setCards(parsed.cards);
    }
    if (parsed.transactions && Array.isArray(parsed.transactions)) {
      setTransactions(parsed.transactions);
    }
    if (parsed.recurringExpenses && Array.isArray(parsed.recurringExpenses)) {
      setRecurringExpenses(parsed.recurringExpenses);
      saveRecurringExpenses(parsed.recurringExpenses);
    }
    if (parsed.budget) {
      setBudget({ monthly: parsed.budget.monthly, byCategory: parsed.budget.byCategory || {} });
    }
    if (parsed.initialCashBalance !== undefined && typeof parsed.initialCashBalance === 'number') {
      setInitialCashBalance(parsed.initialCashBalance);
      saveInitialCashBalance(parsed.initialCashBalance);
    }
  };

  const handleResetData = () => {
    resetAllData();
    setCategories(localizeDefaults(DEFAULT_CATEGORIES, lang));
    setIncomeCategories(localizeDefaults(DEFAULT_INCOME_CATEGORIES, lang));
    setInvestmentAssets(localizeDefaults(DEFAULT_INVESTMENT_ASSETS, lang));
    setInvestmentTransactions([]);
    setCards(DEFAULT_CREDIT_CARDS);
    setTransactions(INITIAL_TRANSACTIONS);
    setInitialCashBalance(0);
    setBudget({ byCategory: {} });
    setRecurringExpenses([]);
  };

  const handleUpdateInitialCashBalance = (newBalance: number) => {
    setInitialCashBalance(newBalance);
    saveInitialCashBalance(newBalance);
    showToast(i18n.toastWalletBalanceUpdated, 'success');
  };

  const totalInvestmentsValuation = calculateInvestmentStats(investmentAssets, transactions).totalCurrentValue;
  const liquidCashBalance = calculateLiquidCashBalance(transactions, initialCashBalance);

  const lookups = { categories, incomeCategories, investmentAssets, cards };

  // Average of the last three full months that have any spending
  const usual = useMemo(() => {
    const now = new Date();
    const months = [1, 2, 3]
      .map((back) => monthTotals(transactions, new Date(now.getFullYear(), now.getMonth() - back, 1)))
      .filter((m) => m.spent > 0);
    const byCategory: Record<string, number> = {};
    for (const m of months) {
      for (const [id, value] of Object.entries(m.byCategory)) byCategory[id] = (byCategory[id] || 0) + value / months.length;
    }
    return { total: months.reduce((sum, m) => sum + m.spent, 0) / (months.length || 1), byCategory };
  }, [transactions]);

  const openTransaction = (transaction: Transaction) => {
    setEditRequest(transaction);
    navigateToTab('history');
  };

  return (
    <div className="min-h-dvh bg-gray-200 dark:bg-black text-gray-900 dark:text-slate-100 selection:bg-coin selection:text-gray-950">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div inert={activeTab === 'add'} className="max-w-md mx-auto min-h-dvh flex flex-col relative bg-gray-100 dark:bg-slate-950">
        <AppHeader activeTab={activeTab} onBack={handleBackNavigation} onOpenSettings={() => navigateToTab('categories')} />

        <main className="flex-1 px-4 pt-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab === 'add' ? 'home' : activeTab}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
            >
              {(activeTab === 'home' || activeTab === 'add') && (
                <HomeView
                  {...lookups}
                  transactions={transactions}
                  recurringExpenses={recurringExpenses}
                  budget={budget}
                  cash={liquidCashBalance}
                  invested={totalInvestmentsValuation}
                  onNavigate={navigateToTab}
                  onOpenBudget={() => setShowBudget(true)}
                  onOpenRecurring={() => setShowRecurring(true)}
                  onOpenTransaction={openTransaction}
                />
              )}

              {activeTab === 'cards' && (
                <CreditCardsView
                  cards={cards}
                  transactions={transactions}
                  categories={categories}
                  initialCashBalance={initialCashBalance}
                  onUpdateInitialBalance={handleUpdateInitialCashBalance}
                  onAddCard={handleAddCard}
                  onDeleteCard={handleDeleteCard}
                  onAddPayment={handleAddTransaction}
                  onUpdateCard={handleUpdateCard}
                />
              )}

              {activeTab === 'investments' && (
                <InvestmentsView
                  assets={investmentAssets}
                  transactions={transactions}
                  initialCashBalance={initialCashBalance}
                  onAddAsset={handleAddInvestmentAsset}
                  onUpdateAsset={handleUpdateInvestmentAsset}
                  onDeleteAsset={handleDeleteInvestmentAsset}
                  onAddTransaction={handleAddTransaction}
                  onUpdateTransaction={handleUpdateTransaction}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  categories={categories}
                  incomeCategories={incomeCategories}
                  cards={cards}
                  transactions={transactions}
                  investmentAssets={investmentAssets}
                  isDarkMode={isDarkMode}
                />
              )}

              {activeTab === 'history' && (
                <TransactionsView
                  categories={categories}
                  incomeCategories={incomeCategories}
                  investmentAssets={investmentAssets}
                  cards={cards}
                  transactions={transactions}
                  onDeleteTransaction={handleDeleteTransaction}
                  editRequest={editRequest}
                  onEditRequestDone={() => setEditRequest(null)}
                  onUpdateTransaction={handleUpdateTransaction}
                  onBatchUpdateTransactions={handleBatchUpdateTransactions}
                  recurringExpenses={recurringExpenses}
                />
              )}

              {activeTab === 'categories' && (
                <CategoriesView
                  categories={categories}
                  transactions={transactions}
                  onAddCategory={handleAddCategory}
                  onUpdateCategory={handleUpdateCategory}
                  onReorderCategories={handleReorderCategories}
                  onDeleteCategoryWithOptions={handleDeleteCategoryWithOptions}
                  isDarkMode={isDarkMode}
                  onToggleTheme={handleToggleTheme}
                  purse={purse}
                  onChangePurse={setPurse}
                  onOpenBudget={() => setShowBudget(true)}
                  onOpenRecurring={() => setShowRecurring(true)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <BottomNav activeTab={activeTab} onNavigate={navigateToTab} />
      </div>

      {activeTab === 'add' && (
        <AddEntryView
          categories={categories}
          incomeCategories={incomeCategories}
          cards={cards}
          transactions={transactions}
          onAddTransaction={handleAddTransaction}
          onAddCategory={() => navigateToTab('categories')}
          onClose={handleBackNavigation}
        />
      )}

      <BackupSheet
        onExportData={handleExportData}
        onExportCsv={handleExportCsv}
        onImportData={handleImportData}
        onResetData={handleResetData}
        onShowToast={showToast}
      />
      <BudgetSheet
        open={showBudget}
        onClose={() => setShowBudget(false)}
        budget={budget}
        categories={categories}
        usual={usual}
        onSave={setBudget}
      />
      <RecurringSheet
        open={showRecurring}
        onClose={() => setShowRecurring(false)}
        recurringExpenses={recurringExpenses}
        categories={categories}
        cards={cards}
        onAdd={handleAddRecurringExpense}
        onUpdate={handleUpdateRecurringExpense}
        onDelete={handleDeleteRecurringExpense}
      />
    </div>
  );
}
