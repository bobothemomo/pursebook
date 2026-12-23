import React,{ useMemo,useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Budget, RecurringExpense, Transaction } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale, tt } from '../i18n/text';
import { budgetLeft, monthTotals } from '../utils/budget';
import { calculateCardCycleInfo } from '../utils/storage';
import { upcomingPayments } from '../utils/upcoming';
import { Coin } from './CategoryIcon';
import { PursePanel } from './Purse';
import { Lookups, TransactionRow } from './TransactionRow';
import type { ActiveTab } from './BottomNav';

interface HomeViewProps extends Lookups {
  transactions: Transaction[];
  recurringExpenses: RecurringExpense[];
  budget: Budget;
  cash: number;
  invested: number;
  onNavigate: (tab: ActiveTab) => void;
  onOpenBudget: () => void;
  onOpenRecurring: () => void;
  onOpenTransaction: (transaction: Transaction) => void;
}

const Section: React.FC<{ title: string; action: string; onAction: () => void; children: React.ReactNode }> = ({ title, action, onAction, children }) => (
  <section className="bg-white dark:bg-slate-850 rounded-3xl px-4 pt-2 pb-2">
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      <button type="button" onClick={onAction} className="min-h-11 pl-4 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
        {action}
      </button>
    </div>
    {children}
  </section>
);

export const HomeView: React.FC<HomeViewProps> = ({
  transactions,
  recurringExpenses,
  budget,
  cash,
  invested,
  onNavigate,
  onOpenBudget,
  onOpenRecurring,
  onOpenTransaction,
  ...lookups
}) => {
  const { t: i18n, formatCurrency } = useI18n();
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const { categories, cards } = lookups;
  const now = new Date();

  const { spent, earned, byCategory } = useMemo(() => monthTotals(transactions), [transactions]);
  const upcoming = useMemo(() => upcomingPayments(recurringExpenses, cards, transactions), [recurringExpenses, cards, transactions]);
  const latest = useMemo(
    () => transactions.filter((t) => new Date(t.date) <= new Date()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    [transactions],
  );
  const owed = cards.reduce((sum, c) => sum + calculateCardCycleInfo(c, transactions).totalUnpaidDebt, 0);

  const limit = budget.monthly || 0;
  const { left, daysLeft, perDay } = budgetLeft(limit, spent);
  // Without a budget the purse shows what is left of this month's income.
  const level = limit ? left / limit : earned > 0 ? (earned - spent) / earned : 0;

  const categoryRows = categories
    .map((c) => ({ ...c, spent: byCategory[c.id] || 0, limit: budget.byCategory[c.id] || 0 }))
    .filter((c) => c.spent > 0 || c.limit > 0)
    // Categories with a limit come first, the ones closest to it on top.
    .sort((a, b) => (b.limit ? b.spent / b.limit : 0) - (a.limit ? a.spent / a.limit : 0) || b.spent - a.spent)
    .slice(0, 5);
  const biggest = Math.max(...categoryRows.map((c) => c.spent), 1);

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueText = (date: Date) => {
    const days = Math.round((date.getTime() - today.getTime()) / 86400000);
    if (days < 0) return tt('overdue');
    if (days === 0) return i18n.today.toLowerCase();
    if (days === 1) return i18n.tomorrow.toLowerCase();
    return tt('in {n} days', { n: days });
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={onOpenBudget} className="block w-full cursor-pointer active:scale-[0.99] transition-transform">
        <PursePanel level={level}>
          {limit ? (
            <>
              <span className="text-[15px] text-white/85">{left >= 0 ? tt('Left to spend') : tt('Over budget by')}</span>
              <span className="figure text-[44px] leading-[1.1] font-semibold">{formatCurrency(Math.abs(left))}</span>
              <span className="mt-1 text-[15px] text-white/85">
                {left > 0
                  ? daysLeft > 1
                    ? tt('{amount} a day for {n} days', { amount: formatCurrency(Math.floor(perDay)), n: daysLeft })
                    : tt('Last day of the month')
                  : tt('{spent} spent of {limit}', { spent: formatCurrency(spent), limit: formatCurrency(limit) })}
              </span>
            </>
          ) : (
            <>
              <span className="text-[15px] text-white/85">{tt('Spent this month')}</span>
              <span className="figure text-[44px] leading-[1.1] font-semibold">{formatCurrency(spent)}</span>
              <span className="mt-2 px-4 py-2 rounded-full bg-coin text-gray-950 text-sm font-semibold">{tt('Set a budget')}</span>
            </>
          )}
        </PursePanel>
      </button>

      <div className="grid grid-cols-3 text-center">
        {[
          { label: i18n.cashBank, value: cash, tab: 'cards' as const },
          { label: tt('Owed on cards'), value: owed, tab: 'cards' as const },
          { label: i18n.investments, value: invested, tab: 'investments' as const },
        ].map((item, i) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.tab)}
            className={`px-1 py-1.5 min-w-0 cursor-pointer active:opacity-70 ${i ? 'border-l border-gray-300 dark:border-slate-700' : ''}`}
          >
            <span className="figure block text-[17px] font-semibold truncate">{formatCurrency(item.value)}</span>
            <span className="block text-[13px] text-gray-500 dark:text-slate-400 truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {upcoming.length > 0 && (
        <Section title={tt('Coming up')} action={i18n.recurringExpenses} onAction={onOpenRecurring}>
          {(showAllUpcoming ? upcoming : upcoming.slice(0, 3)).map((item) => (
            <div key={item.id} className="flex items-center gap-3 py-2">
              <span className="w-11 text-center shrink-0">
                <span className="figure block text-xl font-semibold leading-none">{item.date.getDate()}</span>
                <span className="block text-xs text-gray-500 dark:text-slate-400">{item.date.toLocaleDateString(dateLocale(), { month: 'short' })}</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold leading-snug truncate">{item.title || tt('Installment')}</span>
                <span className="block text-[13px] text-gray-500 dark:text-slate-400 truncate">
                  {item.kind === 'card' ? tt('Card statement') : item.kind === 'installment' ? tt('Installment {n}', { n: item.detail }) : tt('Every month')}
                  {', '}
                  {dueText(item.date)}
                </span>
              </span>
              <span className="figure text-base font-semibold shrink-0">{formatCurrency(item.amount)}</span>
            </div>
          ))}
          {upcoming.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllUpcoming(!showAllUpcoming)}
              className="w-full min-h-11 text-sm font-semibold text-gray-500 dark:text-slate-400 cursor-pointer"
            >
              {showAllUpcoming ? tt('Show less') : tt('Show {n} more', { n: upcoming.length - 3 })}
            </button>
          )}
        </Section>
      )}

      {categoryRows.length > 0 && (
        <Section title={tt('Where it goes')} action={tt('Limits')} onAction={onOpenBudget}>
          {categoryRows.map((c) => {
            const over = c.limit > 0 && c.spent > c.limit;
            const width = c.limit ? (c.spent / c.limit) * 100 : (c.spent / biggest) * 100;
            return (
              <div key={c.id} className="flex items-center gap-3 py-2">
                <Coin icon={c.icon} color={c.color} size={34} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-semibold truncate">{c.name}</span>
                    <span className="figure text-[15px] shrink-0">
                      <span className="font-semibold">{formatCurrency(c.spent)}</span>
                      {c.limit > 0 && <span className="text-gray-500 dark:text-slate-400"> / {formatCurrency(c.limit)}</span>}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 dark:bg-slate-750 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${over ? 'bg-rose-500' : c.limit ? 'bg-blue-600 dark:bg-blue-400' : 'bg-gray-300 dark:bg-slate-600'}`}
                      style={{ width: `${Math.min(100, width)}%` }}
                    />
                  </div>
                  {over && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{tt('{amount} over the limit', { amount: formatCurrency(c.spent - c.limit) })}</p>
                  )}
                </div>
              </div>
            );
          })}
        </Section>
      )}

      {latest.length > 0 ? (
        <Section title={tt('Latest')} action={tt('See all')} onAction={() => onNavigate('history')}>
          {latest.map((t) => (
            <TransactionRow key={t.id} transaction={t} {...lookups} when="day" onOpen={onOpenTransaction} />
          ))}
        </Section>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate('add')}
          className="w-full bg-white dark:bg-slate-850 rounded-3xl p-5 flex items-center justify-between text-left cursor-pointer"
        >
          <span>
            <span className="block text-lg font-semibold">{tt('Add your first expense')}</span>
            <span className="block text-sm text-gray-500 dark:text-slate-400">{tt('It takes an amount and a category.')}</span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
      )}
    </div>
  );
};
