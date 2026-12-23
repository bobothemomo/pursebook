import { dateLocale, tt } from '../i18n/text';
import React,{ useState,useMemo,useRef,useEffect } from 'react';
import { Category, CreditCard, Transaction, IncomeCategory, InvestmentAsset, RecurringExpense } from '../types';
import { loadIncomeCategories, loadInvestmentAssets } from '../utils/storage';
import { useI18n } from '../i18n/I18nContext';
import { useBackHandler } from '../utils/backButton';
import { CalendarDays, Check, ChevronDown, CreditCard as CardIcon, List, Search, Trash2, Wallet, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CategoryStrip } from './CategoryStrip';
import { InstallmentSheet } from './InstallmentSheet';
import { SpendCalendar } from './SpendCalendar';
import { TransactionRow } from './TransactionRow';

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
  /** An entry another screen asked to open for editing. */
  editRequest?: Transaction | null;
  onEditRequestDone?: () => void;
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
  editRequest,
  onEditRequestDone,
}) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [search, setSearch] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [installmentTargetTx, setInstallmentTargetTx] = useState<Transaction | null>(null);
  const [isFutureAccordionOpen, setIsFutureAccordionOpen] = useState<boolean>(false);

  useBackHandler(() => {
    if (editingTx) {
      setEditingTx(null);
      return;
    }
  }, Boolean(editingTx), 15);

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

  useEffect(() => {
    if (!editRequest) return;
    openEditModal(editRequest);
    onEditRequestDone?.();
  }, [editRequest]);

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
  }, [pastAndCurrentTransactions.length, visibleCount, view]);

  const lookups = { categories, incomeCategories: incomeCats, investmentAssets: invAssets, cards };

  // Entries grouped by day, with what was spent on each
  const days = useMemo(() => {
    const groups: Array<{ key: string; date: Date; spent: number; items: Transaction[] }> = [];
    for (const t of pastAndCurrentTransactions.slice(0, visibleCount)) {
      const date = new Date(t.date);
      const key = date.toDateString();
      let group = groups[groups.length - 1];
      if (group?.key !== key) {
        group = { key, date, spent: 0, items: [] };
        groups.push(group);
      }
      if (t.type === 'expense') group.spent += Number(t.amount) || 0;
      group.items.push(t);
    }
    return groups;
  }, [pastAndCurrentTransactions, visibleCount]);

  const dayName = (date: Date) => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === new Date().toDateString()) return i18n.today;
    if (date.toDateString() === yesterday.toDateString()) return tt('Yesterday');
    return date.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  };

  const filterStyle = (on: boolean) =>
    `h-11 min-w-0 flex-1 rounded-full pl-4 pr-9 text-sm font-medium appearance-none focus:outline-none cursor-pointer ${
      on ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-850'
    }`;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex gap-2">
          <label className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 text-gray-400 dark:text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder={tt('Search notes and amounts')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-12 bg-white dark:bg-slate-850 rounded-full pl-12 pr-4 text-[15px] placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          <button
            type="button"
            onClick={() => setView(view === 'list' ? 'calendar' : 'list')}
            aria-pressed={view === 'calendar'}
            aria-label={view === 'list' ? tt('Show the calendar') : tt('Show the list')}
            className="w-12 h-12 shrink-0 rounded-full bg-white dark:bg-slate-850 flex items-center justify-center cursor-pointer active:bg-gray-200 dark:active:bg-slate-800"
          >
            {view === 'list' ? <CalendarDays className="w-5 h-5" /> : <List className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex gap-2">
          {[
            {
              value: selectedTypeFilter,
              set: setSelectedTypeFilter,
              label: i18n.allTransactionTypes,
              options: [
                ['all', i18n.allTransactionTypes],
                ['expense', i18n.onlyExpenses],
                ['recurring', i18n.recurringExpenses],
                ['income', i18n.income],
                ['card_payment', i18n.onlyCardPayments],
                ['investment', i18n.investments],
              ],
            },
            {
              value: selectedCategoryFilter,
              set: setSelectedCategoryFilter,
              label: i18n.allCategories,
              options: [['all', i18n.allCategories], ...categories.map((c) => [c.id, c.name])],
            },
          ].map((filter) => (
            <span key={filter.label} className="relative flex-1 min-w-0 flex">
              <select value={filter.value} onChange={(e) => filter.set(e.target.value)} aria-label={filter.label} className={filterStyle(filter.value !== 'all')}>
                {filter.options.map(([id, name]) => (
                  <option key={id} value={id} className="bg-white text-gray-900">{name}</option>
                ))}
              </select>
              <ChevronDown className={`w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${filter.value !== 'all' ? 'text-white' : ''}`} />
            </span>
          ))}
        </div>
      </div>

      {view === 'calendar' ? (
        <SpendCalendar transactions={filteredTransactions} {...lookups} onOpen={openEditModal} />
      ) : (
        <>
          {futureInstallments.length > 0 && (
            <div className="bg-white dark:bg-slate-850 rounded-3xl px-4">
              <button
                type="button"
                onClick={() => setIsFutureAccordionOpen((prev) => !prev)}
                aria-expanded={isFutureAccordionOpen}
                className="w-full min-h-15 flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold">{tt('Upcoming installments')}</span>
                  <span className="block text-[13px] text-gray-500 dark:text-slate-400">{tt('{n} installments', { n: futureInstallments.length })}</span>
                </span>
                <span className="figure text-base font-semibold">{formatCurrency(totalFutureCommitment)}</span>
                <ChevronDown className={`w-5 h-5 transition-transform ${isFutureAccordionOpen ? 'rotate-180' : ''}`} />
              </button>
              {isFutureAccordionOpen && (
                <div className="pb-2">
                  {futureInstallments.map((t) => (
                    <TransactionRow key={t.id} transaction={t} {...lookups} when="day" onOpen={setInstallmentTargetTx} />
                  ))}
                </div>
              )}
            </div>
          )}

          {days.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg font-semibold">{i18n.noTransactionFound}</p>
              <p className="text-[15px] text-gray-500 dark:text-slate-400">{transactions.length ? i18n.tryChangingSearch : tt('Tap the plus button to add one.')}</p>
            </div>
          )}

          {days.map((day) => (
            <section key={day.key}>
              <div className="flex items-baseline justify-between px-1 pb-1.5">
                <h2 className="text-[15px] font-semibold">{dayName(day.date)}</h2>
                {day.spent > 0 && day.items.length > 1 && <span className="figure text-sm text-gray-500 dark:text-slate-400">{formatCurrency(day.spent)}</span>}
              </div>
              <div className="bg-white dark:bg-slate-850 rounded-3xl px-4 py-1">
                {day.items.map((t) => (
                  <TransactionRow key={t.id} transaction={t} {...lookups} onOpen={openEditModal} />
                ))}
              </div>
            </section>
          ))}

          {pastAndCurrentTransactions.length > visibleCount && <div ref={loadMoreRef} className="h-10" />}
        </>
      )}

      {/* Edit Transaction Modal */}
      <AnimatePresence>
        {editingTx && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center"
            onClick={() => setEditingTx(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">
                  {i18n.editTransaction}
                </h3>
                <button
                  onClick={() => setEditingTx(null)}
                  className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 dark:text-slate-500 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                  {i18n.amount}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 text-base font-semibold">{currency.symbol}</span>
                  <input
                    type="number"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    step="0.01"
                    min="0"
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-3 pl-8 pr-4 text-base font-semibold text-gray-900 dark:text-slate-100 focus:outline-none transition-colors"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Note */}
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                  {i18n.note}
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-3 px-4 text-[15px] text-gray-900 dark:text-slate-100 focus:outline-none transition-colors"
                  placeholder={i18n.notePlaceholder}
                />
              </div>

              {/* Category / Asset / Card Selection depending on transaction type */}
              {editingTx.type === 'expense' && (
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                    {i18n.category}
                  </label>
                  <CategoryStrip categories={categories} value={editCategoryId} onChange={setEditCategoryId} />
                </div>
              )}

              {editingTx.type === 'income' && (
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                    {i18n.category}
                  </label>
                  <CategoryStrip categories={incomeCats} value={editCategoryId} onChange={setEditCategoryId} />
                </div>
              )}

              {editingTx.type === 'card_payment' && (
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                    {i18n.creditCard}
                  </label>
                  <select
                    value={editCardId}
                    onChange={(e) => setEditCardId(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-500"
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
                    <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                      {i18n.investments}
                    </label>
                    <select
                      value={editAssetId}
                      onChange={(e) => setEditAssetId(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-indigo-500"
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
                      <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                        {i18n.realizedPL} ({currency.symbol})
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={editProfitOrLoss}
                        onChange={(e) => setEditProfitOrLoss(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Payment Source (Only for Expenses) */}
              {editingTx.type === 'expense' && (
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                    {i18n.paymentSource}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditSourceType('credit_card')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[15px] font-semibold border-2 transition-all cursor-pointer ${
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
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-[15px] font-semibold border-2 transition-all cursor-pointer ${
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
                      className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-700 dark:text-slate-200 font-medium focus:outline-none focus:border-blue-500 mt-2"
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
                <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                  {i18n.dateTime}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-700 dark:text-slate-200 focus:outline-none transition-colors"
                  />
                  <input
                    type="time"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-700 dark:text-slate-200 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {editingTx.type === 'expense' && (
                <button
                  type="button"
                  onClick={() => {
                    setInstallmentTargetTx(editingTx);
                    setEditingTx(null);
                  }}
                  className="w-full min-h-12 flex items-center justify-between text-left text-[15px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {editingTx.installmentGroupId
                    ? tt('Installment plan active ({n}/{total})', { n: editingTx.installmentNumber, total: editingTx.installmentTotal })
                    : tt('Split into installments')}
                  <ChevronDown className="w-5 h-5 -rotate-90" />
                </button>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    onDeleteTransaction(editingTx.id);
                    setEditingTx(null);
                  }}
                  className="px-5 h-12 rounded-2xl text-rose-600 dark:text-rose-400 text-[15px] font-semibold flex items-center gap-2 cursor-pointer active:bg-rose-50 dark:active:bg-rose-600/20"
                >
                  <Trash2 className="w-4.5 h-4.5" />
                  {i18n.delete}
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={!editAmount || parseFloat(editAmount) <= 0}
                  className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-slate-700 text-white text-[15px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {i18n.save}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <InstallmentSheet
        transaction={installmentTargetTx}
        allTransactions={transactions}
        onClose={() => setInstallmentTargetTx(null)}
        onApply={handleApplyInstallments}
        onRevert={handleRevertInstallmentPlan}
      />
    </div>
  );
};
