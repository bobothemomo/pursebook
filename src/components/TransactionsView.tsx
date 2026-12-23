import { tt } from '../i18n/text';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Category, CreditCard, Transaction, IncomeCategory, InvestmentAsset, RecurringExpense } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { formatShortDate, loadIncomeCategories, loadInvestmentAssets } from '../utils/storage';
import { useI18n } from '../i18n/I18nContext';
import { useBackHandler } from '../utils/backButton';
import {
  Search,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  FileText,
  Pencil,
  X,
  Check,
  CreditCard as CardIcon,
  Wallet,
  Clock,
  TrendingUp,
  Coins,
  Sparkles,
  CalendarClock,
  Layers,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { InstallmentModal } from './InstallmentModal';

interface TransactionsViewProps {
  categories: Category[];
  incomeCategories?: IncomeCategory[];
  investmentAssets?: InvestmentAsset[];
  cards: CreditCard[];
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
  onUpdateTransaction: (updatedTx: Transaction) => void;
  onBatchUpdateTransactions?: (updater: (prev: Transaction[]) => Transaction[]) => void;
  recurringExpenses?: RecurringExpense[];
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  categories,
  incomeCategories,
  investmentAssets,
  cards,
  transactions,
  onDeleteTransaction,
  onUpdateTransaction,
  onBatchUpdateTransactions,
  recurringExpenses,
}) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [search, setSearch] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [installmentTargetTx, setInstallmentTargetTx] = useState<Transaction | null>(null);
  const [isFutureAccordionOpen, setIsFutureAccordionOpen] = useState<boolean>(false);

  useBackHandler(() => {
    if (installmentTargetTx) {
      setInstallmentTargetTx(null);
      return;
    }
    if (deleteConfirmId) {
      setDeleteConfirmId(null);
      return;
    }
    if (editingTx) {
      setEditingTx(null);
      return;
    }
  }, Boolean(deleteConfirmId || editingTx || installmentTargetTx), 15);

  // Lazy loading / Pagination state
  const [visibleCount, setVisibleCount] = useState<number>(25);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Edit form state
  const [editAmount, setEditAmount] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [editCategoryId, setEditCategoryId] = useState<string>('');
  const [editSourceType, setEditSourceType] = useState<'credit_card' | 'cash_bank'>('credit_card');
  const [editCardId, setEditCardId] = useState<string>('');
  const [editAssetId, setEditAssetId] = useState<string>('');
  const [editProfitOrLoss, setEditProfitOrLoss] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editTime, setEditTime] = useState<string>('');

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setEditAmount(tx.amount.toString());
    setEditNote(tx.note || '');
    setEditCategoryId(tx.categoryId || '');
    setEditSourceType(tx.sourceType || 'cash_bank');
    setEditCardId(tx.creditCardId || (cards[0]?.id || ''));
    setEditAssetId(tx.investmentAssetId || (invAssets[0]?.id || ''));
    setEditProfitOrLoss(tx.profitOrLoss !== undefined && tx.profitOrLoss !== null ? tx.profitOrLoss.toString() : '');
    const d = new Date(tx.date);
    // Format for date input (YYYY-MM-DD)
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setEditDate(`${year}-${month}-${day}`);
    // Format for time input (HH:MM)
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    setEditTime(`${hours}:${minutes}`);
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    const parsedAmount = parseFloat(editAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    // Combine date and time
    const [year, month, day] = editDate.split('-').map(Number);
    const [hours, minutes] = editTime.split(':').map(Number);
    const newDate = new Date(year, month - 1, day, hours, minutes);

    const isExp = editingTx.type === 'expense';
    const isInc = editingTx.type === 'income';
    const isCardPay = editingTx.type === 'card_payment';
    const isInv = editingTx.type === 'investment_deposit' || editingTx.type === 'investment_withdraw';

    let parsedPL: number | undefined = undefined;
    if (editProfitOrLoss.trim() !== '') {
      const plNum = parseFloat(editProfitOrLoss);
      if (!isNaN(plNum)) parsedPL = plNum;
    }

    const updatedTx: Transaction = {
      ...editingTx,
      amount: parsedAmount,
      note: editNote.trim() || undefined,
      categoryId: isCardPay
        ? (editingTx.categoryId || 'cat-other')
        : isInv
        ? (editingTx.categoryId || 'investment')
        : editCategoryId,
      sourceType: isExp
        ? editSourceType
        : 'cash_bank',
      creditCardId: isCardPay
        ? (editCardId || undefined)
        : isExp && editSourceType === 'credit_card'
        ? (editCardId || undefined)
        : undefined,
      investmentAssetId: isInv
        ? (editAssetId || undefined)
        : undefined,
      profitOrLoss: editingTx.type === 'investment_withdraw' ? parsedPL : editingTx.profitOrLoss,
      date: newDate.toISOString(),
    };

    onUpdateTransaction(updatedTx);
    setEditingTx(null);
  };

  const handleConfirmDelete = (id: string) => {
    onDeleteTransaction(id);
    setDeleteConfirmId(null);
  };

  const handleApplyInstallments = (originalTxId: string, newTransactions: Transaction[]) => {
    if (onBatchUpdateTransactions) {
      onBatchUpdateTransactions((prev) => {
        const remaining = prev.filter((t) => t.id !== originalTxId);
        return [...newTransactions, ...remaining];
      });
    } else {
      onDeleteTransaction(originalTxId);
      newTransactions.forEach(onUpdateTransaction);
    }
  };

  const handleRevertInstallmentPlan = (groupId: string, singleTx: Transaction, removedIds: string[]) => {
    if (onBatchUpdateTransactions) {
      onBatchUpdateTransactions((prev) => {
        const removedSet = new Set(removedIds);
        return [singleTx, ...prev.filter((t) => !removedSet.has(t.id) && t.id !== singleTx.id)];
      });
    } else {
      removedIds.forEach(onDeleteTransaction);
      onUpdateTransaction(singleTx);
    }
  };

  const incomeCats = useMemo(
    () => (incomeCategories && incomeCategories.length > 0 ? incomeCategories : loadIncomeCategories()),
    [incomeCategories]
  );
  const invAssets = useMemo(
    () => (investmentAssets && investmentAssets.length > 0 ? investmentAssets : loadInvestmentAssets()),
    [investmentAssets]
  );

  const isTransactionRecurring = (t: Transaction) => {
    if (t.isRecurring || t.recurringExpenseId) return true;
    if (!recurringExpenses || recurringExpenses.length === 0) return false;
    const note = (t.note || '').trim().toLowerCase();
    if (!note) return false;
    return recurringExpenses.some((r) => r.title.trim().toLowerCase() === note);
  };

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((t) => {
        // Type filter
        if (selectedTypeFilter !== 'all') {
          if (selectedTypeFilter === 'recurring') {
            if (!isTransactionRecurring(t)) {
              return false;
            }
          } else if (selectedTypeFilter === 'investment') {
            if (t.type !== 'investment_deposit' && t.type !== 'investment_withdraw') {
              return false;
            }
          } else if (t.type !== selectedTypeFilter) {
            return false;
          }
        }

        // Category filter
        if (selectedCategoryFilter !== 'all' && t.categoryId !== selectedCategoryFilter) {
          return false;
        }

        // Search term
        if (search.trim()) {
          const query = search.toLowerCase();
          const cat = categories.find((c) => c.id === t.categoryId);
          const incCat = incomeCats.find((c) => c.id === t.categoryId);
          const invAsset = invAssets.find((a) => a.id === t.investmentAssetId);
          const card = cards.find((c) => c.id === t.creditCardId);
          const matchNote = t.note?.toLowerCase().includes(query);
          const matchCat = cat?.name.toLowerCase().includes(query);
          const matchIncCat = incCat?.name.toLowerCase().includes(query);
          const matchInvAsset = invAsset?.name.toLowerCase().includes(query);
          const matchCard = card?.name.toLowerCase().includes(query);
          const matchAmount = t.amount.toString().includes(query);

          if (!matchNote && !matchCat && !matchIncCat && !matchInvAsset && !matchCard && !matchAmount) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [
    transactions,
    selectedTypeFilter,
    selectedCategoryFilter,
    search,
    categories,
    incomeCats,
    invAssets,
    cards,
    recurringExpenses,
  ]);

  // Split into future installments vs past & current transactions
  const futureInstallments = useMemo(() => {
    const now = Date.now();
    return filteredTransactions
      .filter((t) => t.installmentGroupId && new Date(t.date).getTime() > now)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [filteredTransactions]);

  const pastAndCurrentTransactions = useMemo(() => {
    const now = Date.now();
    return filteredTransactions.filter(
      (t) => !(t.installmentGroupId && new Date(t.date).getTime() > now)
    );
  }, [filteredTransactions]);

  const totalFutureCommitment = useMemo(() => {
    return futureInstallments.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [futureInstallments]);

  // Reset pagination on filter / search / data change
  useEffect(() => {
    setVisibleCount(25);
  }, [search, selectedTypeFilter, selectedCategoryFilter, transactions]);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 25, pastAndCurrentTransactions.length));
        }
      },
      { rootMargin: '200px' }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }
    return () => observer.disconnect();
  }, [pastAndCurrentTransactions.length]);

  return (
    <div className="w-full max-w-lg mx-auto space-y-4 pb-8">
      {/* Search & Filters */}
      <div className="bg-white dark:bg-slate-850 border border-gray-100 dark:border-slate-750/80 rounded-3xl p-4 space-y-3 shadow-sm transition-colors">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={i18n.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 pl-10 pr-4 text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-2 gap-2">
          {/* Type Filter */}
          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2 px-3 text-xs text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-600"
          >
            <option value="all">{i18n.allTransactionTypes}</option>
            <option value="expense">{i18n.onlyExpenses}</option>
            <option value="recurring">{i18n.recurringExpenses}</option>
            <option value="income">{i18n.income}</option>
            <option value="card_payment">{i18n.onlyCardPayments}</option>
            <option value="investment">{i18n.investments}</option>
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2 px-3 text-xs text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-600"
          >
            <option value="all">{i18n.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Upcoming installments panel */}
      {futureInstallments.length > 0 && (
        <div className="bg-white dark:bg-slate-850 border border-indigo-100 dark:border-indigo-950/70 rounded-3xl overflow-hidden shadow-xs transition-all">
          <button
            type="button"
            onClick={() => setIsFutureAccordionOpen((prev) => !prev)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors cursor-pointer select-none"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/60 shadow-2xs">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100">
                    {tt('Upcoming Installments')}
                  </h4>
                  <span className="bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap border border-indigo-200/60 dark:border-indigo-800/60">
                    {tt('{n} installments', { n: futureInstallments.length })}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
                  {tt('Installments due in the coming months')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <span className="text-[9px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block">
                  {tt('Total')}
                </span>
                <span className="font-extrabold text-xs text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(totalFutureCommitment)}
                </span>
              </div>
              <div className="w-7 h-7 rounded-xl bg-gray-50 dark:bg-slate-800 text-gray-400 dark:text-slate-400 flex items-center justify-center">
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isFutureAccordionOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </div>
          </button>

          {/* Expanded Accordion Body */}
          <AnimatePresence>
            {isFutureAccordionOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden border-t border-indigo-50 dark:border-indigo-950/50 bg-indigo-50/20 dark:bg-indigo-950/10"
              >
                <div className="p-3 space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                  {futureInstallments.map((t) => {
                    const cat = categories.find((c) => c.id === t.categoryId);
                    const card = cards.find((c) => c.id === t.creditCardId);

                    return (
                      <div
                        key={t.id}
                        onClick={() => setInstallmentTargetTx(t)}
                        className="bg-white dark:bg-slate-850/90 border border-gray-100 dark:border-slate-800/80 hover:border-indigo-200 dark:hover:border-indigo-800/60 rounded-2xl p-3 flex items-center justify-between shadow-2xs transition-all cursor-pointer group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 shadow-2xs"
                            style={{ backgroundColor: cat?.color || '#6366f1' }}
                          >
                            <CategoryIcon name={cat?.icon || 'Coins'} size={15} />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-xs text-gray-900 dark:text-slate-100 truncate">
                                {t.note || cat?.name || i18n.expense}
                              </p>
                              <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[9px] font-bold px-1.5 py-0.5 rounded border border-indigo-100 dark:border-indigo-900/40">
                                {tt('Installment {n}/{total}', { n: t.installmentNumber, total: t.installmentTotal })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-slate-500">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-indigo-500 dark:text-indigo-400" />
                                {formatShortDate(t.date)}
                              </span>
                              {card && (
                                <span className="text-gray-500 dark:text-slate-400 truncate">
                                  💳 {card.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-2">
                          <p className="font-extrabold text-xs text-gray-900 dark:text-slate-100">
                            {formatCurrency(t.amount)}
                          </p>
                          <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold group-hover:translate-x-0.5 transition-transform">
                            <ChevronRight className="w-4 h-4" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Transactions List */}
      <div className="space-y-2.5">
        {pastAndCurrentTransactions.length === 0 ? (
          <div className="bg-white dark:bg-slate-850 border border-gray-100 dark:border-slate-750/80 rounded-3xl p-8 text-center space-y-2 shadow-xs transition-colors">
            <FileText className="w-8 h-8 text-gray-300 dark:text-slate-600 mx-auto" />
            <p className="text-gray-800 dark:text-slate-200 font-medium text-sm">
              {futureInstallments.length > 0
                ? tt('No past transactions')
                : i18n.noTransactionFound}
            </p>
            <p className="text-gray-400 dark:text-slate-500 text-xs">
              {futureInstallments.length > 0
                ? tt('Future installments are listed in the "Upcoming Installments" panel above.')
                : i18n.tryChangingSearch}
            </p>
          </div>
        ) : (
          <>
            {pastAndCurrentTransactions.slice(0, visibleCount).map((t) => {
              const isExpense = t.type === 'expense';
            const isIncome = t.type === 'income';
            const isCardPayment = t.type === 'card_payment';
            const isInvDeposit = t.type === 'investment_deposit';
            const isInvWithdraw = t.type === 'investment_withdraw';

            const cat = categories.find((c) => c.id === t.categoryId);
            const incCat = incomeCats.find((c) => c.id === t.categoryId);
            const invAsset = invAssets.find((a) => a.id === t.investmentAssetId);
            const card = cards.find((c) => c.id === t.creditCardId);

            return (
              <div
                key={t.id}
                className="bg-white dark:bg-slate-850 border border-gray-100 dark:border-slate-750/80 hover:border-gray-200 dark:hover:border-slate-700 rounded-2xl p-3.5 flex items-center justify-between shadow-xs transition-all"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* Category / Payment / Investment Icon */}
                  {isExpense && (
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: cat?.color || '#9ca3af' }}
                    >
                      <CategoryIcon name={cat?.icon || 'Coins'} size={20} />
                    </div>
                  )}

                  {isIncome && (
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: incCat?.color || '#10b981' }}
                    >
                      <CategoryIcon name={incCat?.icon || 'ArrowUpRight'} size={20} />
                    </div>
                  )}

                  {isCardPayment && (
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 font-bold border border-blue-100 dark:border-blue-900/60 shadow-2xs">
                      <CardIcon className="w-5 h-5" />
                    </div>
                  )}

                  {isInvDeposit && (
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 font-bold border border-indigo-100 dark:border-indigo-900/60">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                  )}

                  {isInvWithdraw && (
                    <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 font-bold border border-teal-100 dark:border-teal-900/60">
                      <Coins className="w-5 h-5" />
                    </div>
                  )}

                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-xs text-gray-900 dark:text-slate-100 line-clamp-1">
                      {isExpense && (cat?.name || i18n.expense)}
                      {isIncome && (incCat?.name || i18n.income)}
                      {isCardPayment && i18n.cardPayment}
                      {isInvDeposit && (invAsset?.name ? `${invAsset.name} (${i18n.invBuy})` : i18n.investCash)}
                      {isInvWithdraw && (invAsset?.name ? `${invAsset.name} (${i18n.invSell})` : i18n.withdrawCashTitle)}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 line-clamp-1">
                      {t.note ||
                        (isExpense
                          ? card
                            ? card.name
                            : i18n.cashBank
                          : isIncome
                          ? i18n.cashBank
                          : isCardPayment
                          ? card?.name || i18n.creditCard
                          : isInvWithdraw && t.profitOrLoss !== undefined
                          ? t.profitOrLoss >= 0
                            ? `+${formatCurrency(t.profitOrLoss)} ${i18n.profitRealizedShort}`
                            : `${formatCurrency(t.profitOrLoss)} ${i18n.lossRealizedShort}`
                          : i18n.freeAsset)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-gray-400 dark:text-slate-500">
                      <span className="flex items-center gap-1 shrink-0">
                        <Calendar className="w-3 h-3 text-gray-400 dark:text-slate-500" />
                        {formatShortDate(t.date)}
                      </span>
                      {card && (
                        <span className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-semibold border border-blue-100 dark:border-blue-800 truncate shrink">
                          💳 {card.name}
                        </span>
                      )}
                      {t.installmentGroupId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInstallmentTargetTx(t);
                          }}
                          className="bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded font-bold border border-indigo-200/60 dark:border-indigo-800/60 flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                          title={tt('Installment Plan Details')}
                        >
                          <CalendarClock className="w-3 h-3 text-indigo-500 dark:text-indigo-400" />
                          <span>{t.installmentNumber}/{t.installmentTotal}</span>
                        </button>
                      )}
                      {isIncome && (
                        <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-semibold border border-emerald-200/60 dark:border-emerald-900/40 truncate shrink">
                          {i18n.income}
                        </span>
                      )}
                      {(isInvDeposit || isInvWithdraw) && (
                        <span className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded font-semibold border border-indigo-200/60 dark:border-indigo-900/40 truncate shrink">
                          {i18n.investments}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Amount & Actions */}
                <div className="flex items-center gap-2 text-right shrink-0">
                  <div>
                    <p
                      className={`font-extrabold text-sm ${
                        isIncome || isInvWithdraw
                          ? 'text-emerald-600 dark:text-emerald-400 font-black'
                          : isInvDeposit
                          ? 'text-indigo-600 dark:text-indigo-400 font-black'
                          : isCardPayment
                          ? 'text-blue-600 dark:text-blue-400 font-black'
                          : 'text-gray-900 dark:text-slate-100'
                      }`}
                    >
                      {isIncome || isInvWithdraw ? '+' : '-'}
                      {formatCurrency(t.amount)}
                    </p>
                    <span className="text-[10px] text-gray-400 dark:text-slate-500 block font-medium">
                      {isIncome
                        ? i18n.income
                        : isExpense
                        ? i18n.expense
                        : isCardPayment
                        ? i18n.payment
                        : isInvDeposit
                        ? i18n.investmentInflow
                        : i18n.investmentOutflow}
                    </span>
                  </div>

                  {/* Edit Button (For ALL transactions!) */}
                  <button
                    onClick={() => openEditModal(t)}
                    title={i18n.editTransaction}
                    className="text-gray-300 dark:text-slate-600 hover:text-blue-600 dark:hover:text-blue-400 p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  {/* Delete Button */}
                  <button
                    onClick={() => setDeleteConfirmId(t.id)}
                    title={i18n.deleteTransaction}
                    className="text-gray-300 dark:text-slate-600 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Lazy Load Sentinel & Load More Button */}
          {pastAndCurrentTransactions.length > visibleCount && (
            <div ref={loadMoreRef} className="pt-2 pb-3">
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(prev + 25, pastAndCurrentTransactions.length)
                  )
                }
                className="w-full py-2.5 px-4 rounded-2xl bg-gray-50 dark:bg-slate-800/80 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-700 text-xs font-bold text-gray-700 dark:text-slate-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
              >
                <span>
                  {i18n.showMore} ({pastAndCurrentTransactions.length - visibleCount} {i18n.remainingTransactions})
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setDeleteConfirmId(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4"
            >
              <div className="text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center">
                  <Trash2 className="w-7 h-7 text-rose-500 dark:text-rose-400" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-slate-100">{i18n.deleteTransaction}</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  {i18n.deleteConfirmTransaction}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-2.5 rounded-2xl border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {i18n.cancel}
                </button>
                <button
                  onClick={() => handleConfirmDelete(deleteConfirmId)}
                  className="flex-1 py-2.5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold transition-colors cursor-pointer shadow-lg shadow-rose-500/20"
                >
                  {i18n.yesDelete}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Transaction Modal */}
      <AnimatePresence>
        {editingTx && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setEditingTx(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-t-3xl sm:rounded-3xl p-5 w-full max-w-md shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-gray-900 dark:text-slate-100 flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-blue-500" />
                  {i18n.editTransaction}
                </h3>
                <button
                  onClick={() => setEditingTx(null)}
                  className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 dark:text-slate-500 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Taksitlendir Banner (For Expense transactions in Edit modal) */}
              {editingTx.type === 'expense' && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-50/90 to-purple-50/90 dark:from-indigo-950/50 dark:to-purple-950/50 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
                      <CalendarClock className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200 truncate">
                        {editingTx.installmentGroupId
                          ? tt('Installment Plan Active ({n}/{total})', { n: editingTx.installmentNumber, total: editingTx.installmentTotal })
                          : tt('Split into Installments')}
                      </p>
                      <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80 truncate">
                        {editingTx.installmentGroupId
                          ? tt('Review or cancel the installments')
                          : tt('Spread the cost over several months')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingTx;
                      setEditingTx(null);
                      setInstallmentTargetTx(target);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-95 transition-all shrink-0"
                  >
                    {editingTx.installmentGroupId ? tt('View Plan') : tt('Split')}
                  </button>
                </div>
              )}

              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                  {i18n.amount}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 text-sm font-bold">{currency.symbol}</span>
                  <input
                    type="number"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    step="0.01"
                    min="0"
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-3 pl-8 pr-4 text-sm font-bold text-gray-900 dark:text-slate-100 focus:outline-none transition-colors"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Note */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                  {i18n.note}
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-3 px-4 text-xs text-gray-900 dark:text-slate-100 focus:outline-none transition-colors"
                  placeholder={i18n.notePlaceholder}
                />
              </div>

              {/* Category / Asset / Card Selection depending on transaction type */}
              {editingTx.type === 'expense' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                    {i18n.category}
                  </label>
                  <div className="grid grid-cols-4 gap-2 max-h-32 overflow-y-auto">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditCategoryId(cat.id)}
                        className={`flex flex-col items-center gap-1 p-2 rounded-2xl border-2 transition-all cursor-pointer ${
                          editCategoryId === cat.id
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 scale-105 shadow-md'
                            : 'border-gray-100 dark:border-slate-700 hover:border-gray-200 dark:hover:border-slate-600'
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
                          style={{ backgroundColor: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} size={16} />
                        </div>
                        <span className="text-[9px] text-gray-600 dark:text-slate-300 font-medium leading-tight text-center line-clamp-2">
                          {cat.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {editingTx.type === 'income' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                    {i18n.category}
                  </label>
                  <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto">
                    {incomeCats.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditCategoryId(cat.id)}
                        className={`flex flex-col items-center gap-1 p-2 rounded-2xl border-2 transition-all cursor-pointer ${
                          editCategoryId === cat.id
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 scale-105 shadow-md'
                            : 'border-gray-100 dark:border-slate-700 hover:border-gray-200 dark:hover:border-slate-600'
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
                          style={{ backgroundColor: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} size={16} />
                        </div>
                        <span className="text-[9px] text-gray-600 dark:text-slate-300 font-medium leading-tight text-center line-clamp-2">
                          {cat.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {editingTx.type === 'card_payment' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CardIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    {i18n.creditCard}
                  </label>
                  <select
                    value={editCardId}
                    onChange={(e) => setEditCardId(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-xs text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-500"
                  >
                    <option value="">{i18n.selectCard}</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (•••• {c.last4})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(editingTx.type === 'investment_deposit' || editingTx.type === 'investment_withdraw') && (
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      {i18n.investments}
                    </label>
                    <select
                      value={editAssetId}
                      onChange={(e) => setEditAssetId(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-xs text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">{i18n.investments}</option>
                      {invAssets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {editingTx.type === 'investment_withdraw' && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                        {i18n.realizedPL} ({currency.symbol})
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={editProfitOrLoss}
                        onChange={(e) => setEditProfitOrLoss(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Payment Source (Only for Expenses) */}
              {editingTx.type === 'expense' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                    {i18n.paymentSource}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditSourceType('credit_card')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-xs font-semibold border-2 transition-all cursor-pointer ${
                        editSourceType === 'credit_card'
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:border-gray-200 dark:hover:border-slate-600'
                      }`}
                    >
                      <CardIcon className="w-4 h-4" />
                      {i18n.creditCard}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditSourceType('cash_bank')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-xs font-semibold border-2 transition-all cursor-pointer ${
                        editSourceType === 'cash_bank'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:border-gray-200 dark:hover:border-slate-600'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      {i18n.cashBank}
                    </button>
                  </div>

                  {/* Card Selector (if credit card) */}
                  {editSourceType === 'credit_card' && cards.length > 0 && (
                    <select
                      value={editCardId}
                      onChange={(e) => setEditCardId(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-xs text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-500 mt-2"
                    >
                      <option value="">{i18n.selectCard}</option>
                      {cards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (•••• {c.last4})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Date & Time */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  {i18n.dateTime}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-2.5 px-3 text-xs text-gray-700 dark:text-slate-200 focus:outline-none transition-colors"
                  />
                  <input
                    type="time"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-2.5 px-3 text-xs text-gray-700 dark:text-slate-200 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setEditingTx(null)}
                  className="flex-1 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {i18n.cancel}
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={!editAmount || parseFloat(editAmount) <= 0}
                  className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {i18n.save}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Installment Modal (Interactive Monthly Deficit & Debt Simulation) */}
      <InstallmentModal
        transaction={installmentTargetTx}
        allTransactions={transactions}
        categories={categories}
        cards={cards}
        isOpen={Boolean(installmentTargetTx)}
        onClose={() => setInstallmentTargetTx(null)}
        onApplyInstallments={handleApplyInstallments}
        onRevertInstallmentPlan={handleRevertInstallmentPlan}
      />
    </div>
  );
};
