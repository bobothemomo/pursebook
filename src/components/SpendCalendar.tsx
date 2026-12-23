import React,{ useMemo,useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Transaction } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale, tt } from '../i18n/text';
import { Lookups, TransactionRow } from './TransactionRow';

interface SpendCalendarProps extends Lookups {
  transactions: Transaction[];
  onOpen: (transaction: Transaction) => void;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A month where each day is shaded by what was spent on it. Tapping a day lists its entries. */
export const SpendCalendar: React.FC<SpendCalendarProps> = ({ transactions, onOpen, ...lookups }) => {
  const { formatCurrency } = useI18n();
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(() => dayKey(today));

  const byDay = useMemo(() => {
    const days = new Map<string, { spent: number; items: Transaction[] }>();
    for (const t of transactions) {
      const d = new Date(t.date);
      if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) continue;
      const day = days.get(dayKey(d)) ?? { spent: 0, items: [] };
      if (t.type === 'expense') day.spent += Number(t.amount) || 0;
      day.items.push(t);
      days.set(dayKey(d), day);
    }
    return days;
  }, [transactions, month]);

  const spentDays = [...byDay.values()].map((d) => d.spent).filter((v) => v > 0).sort((a, b) => a - b);
  // One large payment such as rent would leave every other day pale, so the darkest shade starts at the 90th percentile.
  const strong = spentDays[Math.floor((spentDays.length - 1) * 0.9)] || 1;
  const total = spentDays.reduce((sum, v) => sum + v, 0);

  const weekStart = ((new Intl.Locale(dateLocale()) as any).getWeekInfo?.().firstDay ?? 1) % 7;
  const blanks = (month.getDay() - weekStart + 7) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2023, 0, 1 + weekStart + i).toLocaleDateString(dateLocale(), { weekday: 'narrow' }),
  );
  const isCurrent = month.getMonth() === today.getMonth() && month.getFullYear() === today.getFullYear();

  const step = (offset: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next);
    const now = next.getMonth() === today.getMonth() && next.getFullYear() === today.getFullYear();
    setSelected(now ? dayKey(today) : '');
  };

  const chosen = byDay.get(selected);
  const arrow = 'w-11 h-11 flex items-center justify-center rounded-full cursor-pointer disabled:opacity-30 active:bg-gray-200 dark:active:bg-slate-800';

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-850 rounded-3xl px-3 pt-2 pb-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => step(-1)} aria-label={tt('Previous month')} className={arrow}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="text-center">
            <p className="figure text-base font-semibold leading-tight">
              {month.toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' })}
            </p>
            <p className="text-[13px] text-gray-500 dark:text-slate-400">{tt('{amount} spent', { amount: formatCurrency(total) })}</p>
          </div>
          <button type="button" onClick={() => step(1)} disabled={isCurrent} aria-label={tt('Next month')} className={arrow}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 mt-2">
          {weekdays.map((name, i) => (
            <span key={i} className="text-center text-xs text-gray-500 dark:text-slate-400 pb-1">{name}</span>
          ))}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length }, (_, i) => {
            const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const key = dayKey(date);
            const spent = byDay.get(key)?.spent ?? 0;
            const share = spent > 0 ? Math.min(1, spent / strong) : 0;
            const shade = share === 0 ? 0 : 18 + share * 82;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                aria-pressed={selected === key}
                aria-label={`${date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' })}, ${formatCurrency(spent)}`}
                style={shade ? { backgroundColor: `color-mix(in oklab, var(--color-blue-600) ${shade}%, transparent)` } : undefined}
                className={`figure aspect-square rounded-full text-[15px] font-medium flex items-center justify-center cursor-pointer ${
                  shade > 55 ? 'text-white' : ''
                } ${selected === key ? 'ring-2 ring-offset-2 ring-coin ring-offset-white dark:ring-offset-slate-850' : ''} ${
                  key === dayKey(today) ? 'underline underline-offset-4 decoration-2' : ''
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="bg-white dark:bg-slate-850 rounded-3xl px-4 py-2">
          {chosen ? (
            [...chosen.items]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((t) => <TransactionRow key={t.id} transaction={t} {...lookups} onOpen={onOpen} />)
          ) : (
            <p className="py-4 text-center text-sm text-gray-500 dark:text-slate-400">{tt('Nothing was entered on this day.')}</p>
          )}
        </div>
      )}
    </div>
  );
};
