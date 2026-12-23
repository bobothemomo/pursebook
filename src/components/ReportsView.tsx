import { dateLocale, percent as percentText, tt } from '../i18n/text';
import React,{ useState,useMemo,useRef,useEffect } from 'react';
import { Category, CreditCard, Transaction, IncomeCategory, InvestmentAsset } from '../types';
import { loadIncomeCategories } from '../utils/storage';
import { useI18n } from '../i18n/I18nContext';
import { cardColor } from '../utils/cardColors';
import { Coin } from './CategoryIcon';
import { TransactionRow } from './TransactionRow';
import { useBackHandler } from '../utils/backButton';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { ChevronDown, X } from 'lucide-react';

interface ReportsViewProps {
  categories: Category[];
  incomeCategories?: IncomeCategory[];
  cards: CreditCard[];
  transactions: Transaction[];
  investmentAssets: InvestmentAsset[];
  isDarkMode?: boolean;
}

type PeriodType = 'this_month' | 'last_month' | 'last_30_days' | 'custom' | 'all';

export const ReportsView: React.FC<ReportsViewProps> = ({
  categories,
  incomeCategories,
  cards,
  transactions,
  investmentAssets,
  isDarkMode = false,
}) => {
  const { t: i18n, formatCurrency } = useI18n();
  const [period, setPeriod] = useState<PeriodType>('this_month');
  const [showCustomDateModal, setShowCustomDateModal] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [visibleHistoryCount, setVisibleHistoryCount] = useState<number>(20);
  const historyLoadMoreRef = useRef<HTMLDivElement | null>(null);

  useBackHandler(() => {
    if (showCustomDateModal) {
      setShowCustomDateModal(false);
      return;
    }
  }, showCustomDateModal, 15);

  // Custom date range state (Defaults to beginning of current year and today)
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-01-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    return new Date().toISOString().slice(0, 10);
  });

  // Filter transactions based on chosen period
  const filteredTransactions = useMemo(() => {
    const now = new Date();

    return transactions.filter((t) => {
      const tDate = new Date(t.date);

      if (period === 'this_month') {
        return (
          tDate.getMonth() === now.getMonth() &&
          tDate.getFullYear() === now.getFullYear()
        );
      } else if (period === 'last_month') {
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return (
          tDate.getMonth() === lastMonth.getMonth() &&
          tDate.getFullYear() === lastMonth.getFullYear()
        );
      } else if (period === 'last_30_days') {
        const diffMs = now.getTime() - tDate.getTime();
        return diffMs >= 0 && diffMs <= 30 * 24 * 60 * 60 * 1000;
      } else if (period === 'custom') {
        if (!customStartDate && !customEndDate) return true;
        const start = customStartDate ? new Date(customStartDate + 'T00:00:00.000Z').getTime() : 0;
        const end = customEndDate ? new Date(customEndDate + 'T23:59:59.999Z').getTime() : Infinity;
        const tTime = tDate.getTime();
        return tTime >= start && tTime <= end;
      }
      return true; // 'all'
    });
  }, [transactions, period, customStartDate, customEndDate]);

  // Memoized sorted transactions for lazy rendering
  const sortedFilteredTransactions = useMemo(() => {
    return [...filteredTransactions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [filteredTransactions]);

  // Reset pagination when filter/period changes
  useEffect(() => {
    setVisibleHistoryCount(20);
  }, [period, customStartDate, customEndDate, transactions]);

  // IntersectionObserver for auto lazy loading as user scrolls
  useEffect(() => {
    if (!showHistory) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleHistoryCount((prev) =>
            Math.min(prev + 20, sortedFilteredTransactions.length)
          );
        }
      },
      { rootMargin: '150px' }
    );

    if (historyLoadMoreRef.current) {
      observer.observe(historyLoadMoreRef.current);
    }
    return () => observer.disconnect();
  }, [showHistory, sortedFilteredTransactions.length]);

  // Incomes & Expenses
  const totalIncome = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }, [filteredTransactions]);

  const totalExpenses = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }, [filteredTransactions]);

  const totalCardPayments = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'card_payment')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }, [filteredTransactions]);

  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

  // Realized Investment Profits/Losses in this period
  const realizedProfitLoss = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'investment_withdraw')
      .reduce((sum, t) => sum + (t.profitOrLoss || 0), 0);
  }, [filteredTransactions]);

  // Income Sources Breakdown Data
  const incomeData = useMemo(() => {
    const incMap: Record<string, number> = {};
    filteredTransactions.forEach((t) => {
      if (t.type === 'income') {
        incMap[t.categoryId] = (incMap[t.categoryId] || 0) + Number(t.amount);
      }
    });

    const incCats = incomeCategories && incomeCategories.length > 0
      ? incomeCategories
      : loadIncomeCategories();

    return incCats
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        value: incMap[cat.id] || 0,
        color: cat.color,
        icon: cat.icon,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [filteredTransactions, incomeCategories]);

  // 1. CATEGORY PIE CHART DATA
  const categoryData = useMemo(() => {
    const catMap: Record<string, number> = {};

    filteredTransactions.forEach((t) => {
      if (t.type === 'expense') {
        catMap[t.categoryId] = (catMap[t.categoryId] || 0) + Number(t.amount);
      }
    });

    return categories
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        value: catMap[cat.id] || 0,
        color: cat.color,
        icon: cat.icon,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [filteredTransactions, categories]);

  // 2. DAILY EXPENSES BAR CHART DATA
  const dailyData = useMemo(() => {
    const dayMap: Record<string, number> = {};

    filteredTransactions.forEach((t) => {
      if (t.type === 'expense') {
        const d = new Date(t.date);
        const isoDate = d.toISOString().split('T')[0];
        dayMap[isoDate] = (dayMap[isoDate] || 0) + Number(t.amount);
      }
    });

    return Object.entries(dayMap)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, amount]) => {
        const d = new Date(date);
        const dStr = d.toLocaleDateString(dateLocale(), {
          day: 'numeric',
          month: 'short',
        });
        return { date: dStr, amount };
      });
  }, [filteredTransactions]);

  // 3. PAYMENT SOURCE BREAKDOWN
  const sourceData = useMemo(() => {
    let cashTotal = 0;
    const cardTotals: Record<string, number> = {};

    filteredTransactions.forEach((t) => {
      if (t.type === 'expense') {
        if (t.sourceType === 'cash_bank') {
          cashTotal += Number(t.amount);
        } else if (t.sourceType === 'credit_card' && t.creditCardId) {
          cardTotals[t.creditCardId] = (cardTotals[t.creditCardId] || 0) + Number(t.amount);
        } else {
          cashTotal += Number(t.amount);
        }
      }
    });

    const result = [
      { name: i18n.cashBank, value: cashTotal, color: '#1c7a48' },
    ];

    cards.forEach((card) => {
      if (cardTotals[card.id]) {
        result.push({
          name: card.name,
          value: cardTotals[card.id],
          color: cardColor(card.color),
        });
      }
    });

    return result.filter((r) => r.value > 0);
  }, [filteredTransactions, cards]);

  // How this month compares with the same days of last month
  const change = useMemo(() => {
    if (period !== 'this_month') return null;
    const now = new Date();
    const until = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), 23, 59, 59);
    if (until.getMonth() === now.getMonth()) until.setDate(0); // the 31st in a shorter month
    const sum = (from: Date, to: Date) =>
      transactions.reduce((total, t) => {
        const d = new Date(t.date);
        return t.type === 'expense' && d >= from && d <= to ? total + Number(t.amount) : total;
      }, 0);
    const before = sum(new Date(until.getFullYear(), until.getMonth(), 1), until);
    const current = sum(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59));
    return before > 0 ? Math.round(((current - before) / before) * 100) : null;
  }, [transactions, period]);

  const shortDate = (value: string) => (value ? new Date(value).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }) : '');

  return (
    <div className="w-full max-w-lg mx-auto space-y-4 pb-8">
      <div className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar">
        {([
          ['this_month', i18n.thisMonth],
          ['last_month', i18n.lastMonth],
          ['last_30_days', i18n.last30Days],
          ['all', i18n.allTime],
          ['custom', period === 'custom' ? `${shortDate(customStartDate)} – ${shortDate(customEndDate)}` : i18n.customRange],
        ] as Array<[PeriodType, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={period === id}
            onClick={() => (id === 'custom' ? setShowCustomDateModal(true) : setPeriod(id))}
            className={`h-11 px-4 rounded-full text-[15px] whitespace-nowrap cursor-pointer ${
              period === id ? 'bg-blue-600 text-white font-semibold' : 'bg-white dark:bg-slate-850 font-medium'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="px-1">
        <p className="text-[15px] text-gray-500 dark:text-slate-400">{i18n.totalExpense}</p>
        <p className="figure text-[44px] leading-tight font-semibold">{formatCurrency(totalExpenses)}</p>
        {change !== null && (
          <p className="text-[15px]">
            {change === 0
              ? tt('The same as last month by this day')
              : change > 0
              ? tt('{p} more than last month by this day', { p: percentText(change) })
              : tt('{p} less than last month by this day', { p: percentText(-change) })}
          </p>
        )}
      </section>

      {dailyData.length > 1 && (
        <section className="bg-white dark:bg-slate-850 rounded-3xl px-3 pt-4 pb-2">
          <h2 className="text-lg font-semibold px-1">{i18n.dailyExpenseTrend}</h2>
          <div className="h-44 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="20%">
                <XAxis dataKey="date" stroke="currentColor" opacity={0.6} fontSize={12} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis stroke="currentColor" opacity={0.6} fontSize={12} tickLine={false} axisLine={false} width={42} tickCount={4} />
                <Tooltip
                  cursor={{ fill: 'currentColor', opacity: 0.06 }}
                  formatter={(val: number) => [formatCurrency(val), i18n.expense]}
                  contentStyle={{
                    backgroundColor: 'var(--color-gray-900)',
                    border: 'none',
                    borderRadius: 12,
                    fontSize: 14,
                  }}
                  labelStyle={{ color: '#fff' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Bar dataKey="amount" fill={isDarkMode ? 'var(--color-blue-400)' : 'var(--color-blue-600)'} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="bg-white dark:bg-slate-850 rounded-3xl px-4 pt-4 pb-3">
        <h2 className="text-lg font-semibold">{i18n.categories}</h2>
        {categoryData.length === 0 ? (
          <p className="py-6 text-[15px] text-gray-500 dark:text-slate-400">{i18n.noExpenseInPeriod}</p>
        ) : (
          <>
            <div className="mt-3 mb-1 h-4 flex gap-0.5 rounded-full overflow-hidden" aria-hidden="true">
              {categoryData.map((cat) => (
                <span key={cat.id} style={{ width: `${(cat.value / totalExpenses) * 100}%`, backgroundColor: cat.color }} />
              ))}
            </div>
            {categoryData.map((cat) => (
              <div key={cat.id} className="flex items-center gap-3 py-2">
                <Coin icon={cat.icon} color={cat.color} size={34} />
                <span className="flex-1 min-w-0 text-[15px] font-medium truncate">{cat.name}</span>
                <span className="figure text-sm text-gray-500 dark:text-slate-400">{percentText(((cat.value / totalExpenses) * 100).toFixed(cat.value / totalExpenses < 0.1 ? 1 : 0))}</span>
                <span className="figure w-24 text-right text-base font-semibold">{formatCurrency(cat.value)}</span>
              </div>
            ))}
          </>
        )}
      </section>

      <section className="bg-white dark:bg-slate-850 rounded-3xl p-4">
        <h2 className="text-lg font-semibold">
          {netSavings >= 0 ? tt('You kept {amount}', { amount: formatCurrency(netSavings) }) : tt('You spent {amount} more than you earned', { amount: formatCurrency(-netSavings) })}
        </h2>
        {totalIncome > 0 && (
          <div className="mt-3 h-4 rounded-full bg-emerald-500 overflow-hidden" role="img" aria-label={`${i18n.savings} ${percentText(savingsRate)}`}>
            <div className="h-full bg-gray-300 dark:bg-slate-600" style={{ width: `${Math.min(100, (totalExpenses / totalIncome) * 100)}%` }} />
          </div>
        )}
        <dl className="mt-2 text-[15px]">
          {[
            ...incomeData.map((inc) => [inc.name, inc.value, 'text-emerald-600 dark:text-emerald-400', '+'] as const),
            [i18n.expense, totalExpenses, '', '-'] as const,
            ...(realizedProfitLoss !== 0 ? [[tt('Realized on investments'), Math.abs(realizedProfitLoss), '', realizedProfitLoss > 0 ? '+' : '-'] as const] : []),
            ...(totalCardPayments > 0 ? [[i18n.totalCardPaymentsReport, totalCardPayments, 'text-gray-500 dark:text-slate-400', ''] as const] : []),
          ].map(([label, value, tone, sign]) => (
            <div key={label} className="flex justify-between py-1.5">
              <dt className="text-gray-600 dark:text-slate-300">{label}</dt>
              <dd className={`figure font-semibold ${tone}`}>{sign}{formatCurrency(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {sourceData.length > 0 && (
        <section className="bg-white dark:bg-slate-850 rounded-3xl px-4 pt-4 pb-3">
          <h2 className="text-lg font-semibold">{tt('Paid with')}</h2>
          {sourceData.map((item) => (
            <div key={item.name} className="py-2">
              <div className="flex justify-between text-[15px]">
                <span className="font-medium">{item.name}</span>
                <span className="figure font-semibold">{formatCurrency(item.value)}</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 dark:bg-slate-750">
                <div className="h-full rounded-full" style={{ width: `${(item.value / totalExpenses) * 100}%`, backgroundColor: item.color }} />
              </div>
            </div>
          ))}
        </section>
      )}

      {sortedFilteredTransactions.length > 0 && (
        <section className="bg-white dark:bg-slate-850 rounded-3xl px-4">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            aria-expanded={showHistory}
            className="w-full min-h-14 flex items-center justify-between text-lg font-semibold cursor-pointer"
          >
            {tt('{n} entries', { n: sortedFilteredTransactions.length })}
            <ChevronDown className={`w-5 h-5 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
          </button>
          {showHistory && (
            <div className="pb-2">
              {sortedFilteredTransactions.slice(0, visibleHistoryCount).map((t) => (
                <TransactionRow
                  key={t.id}
                  transaction={t}
                  categories={categories}
                  incomeCategories={incomeCategories || []}
                  investmentAssets={investmentAssets}
                  cards={cards}
                  when="day"
                />
              ))}
              {sortedFilteredTransactions.length > visibleHistoryCount && <div ref={historyLoadMoreRef} className="h-8" />}
            </div>
          )}
        </section>
      )}

      {/* CUSTOM DATE RANGE PICKER MODAL */}
      {showCustomDateModal && (
        <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
          <div className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="font-semibold text-base text-gray-900 dark:text-slate-100">{i18n.selectCustomDateRange}</h3>
                  <p className="text-[13px] text-gray-500 dark:text-slate-400">{i18n.expenseAnalysisBetweenDates}</p>
                </div>
              </div>
              <button
                onClick={() => setShowCustomDateModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Date Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                  {i18n.startDate}
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-[15px] font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-gray-500 dark:text-slate-400">
                  {i18n.endDate}
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-[15px] font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>


            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setPeriod('custom');
                  setShowCustomDateModal(false);
                }}
                className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>{i18n.showAnalysis}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCustomDateModal(false)}
                className="py-3 px-4 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 font-semibold text-[15px] rounded-2xl transition-colors cursor-pointer"
              >
                {i18n.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
