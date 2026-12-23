import React,{ useEffect,useState } from 'react';
import { Budget, Category } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { tt } from '../i18n/text';
import { Coin } from './CategoryIcon';
import { Sheet } from './Sheet';

interface BudgetSheetProps {
  open: boolean;
  onClose: () => void;
  budget: Budget;
  categories: Category[];
  /** Average monthly spending of the last full months, a starting point for the limits. */
  usual: { total: number; byCategory: Record<string, number> };
  onSave: (budget: Budget) => void;
}

export const BudgetSheet: React.FC<BudgetSheetProps> = ({ open, onClose, budget, categories, usual, onSave }) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [monthly, setMonthly] = useState('');
  const [limits, setLimits] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setMonthly(budget.monthly ? String(budget.monthly) : '');
    setLimits(Object.fromEntries(Object.entries(budget.byCategory).map(([id, value]) => [id, String(value)])));
  }, [open]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = (text: string) => Math.max(0, parseFloat(text) || 0);
    onSave({
      monthly: amount(monthly) || undefined,
      byCategory: Object.fromEntries(
        (Object.entries(limits) as Array<[string, string]>)
          .map(([id, text]) => [id, amount(text)] as [string, number])
          .filter(([, value]) => value > 0),
      ),
    });
    onClose();
  };

  const field = 'figure bg-gray-100 dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right font-semibold';

  return (
    <Sheet open={open} onClose={onClose} title={tt('Monthly budget')} description={tt('The purse on the home screen empties as you spend it.')}>
      <form onSubmit={save} className="space-y-6">
        <div>
          <label className="flex items-center gap-3">
            <span className="figure text-2xl font-semibold text-gray-400 dark:text-slate-500">{currency.symbol}</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              placeholder="0"
              aria-label={tt('Monthly budget')}
              className={`${field} flex-1 min-w-0 text-3xl py-3 px-4`}
            />
          </label>
          {usual.total > 0 && (
            <button
              type="button"
              onClick={() => setMonthly(String(Math.round(usual.total)))}
              className="mt-2 min-h-11 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
            >
              {tt('You usually spend {amount}. Use this', { amount: formatCurrency(Math.round(usual.total)) })}
            </button>
          )}
        </div>

        <div>
          <h4 className="text-base font-semibold">{tt('Limits by category')}</h4>
          <p className="text-sm text-gray-500 dark:text-slate-400">{tt('Leave a category empty if it needs no limit.')}</p>
          <div className="mt-2">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center gap-3 py-1.5">
                <Coin icon={c.icon} color={c.color} size={32} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-medium truncate">{c.name}</span>
                  {usual.byCategory[c.id] > 0 && (
                    <span className="block text-[13px] text-gray-500 dark:text-slate-400">
                      {tt('usually {amount}', { amount: formatCurrency(Math.round(usual.byCategory[c.id])) })}
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={limits[c.id] ?? ''}
                  onChange={(e) => setLimits((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  placeholder="–"
                  aria-label={c.name}
                  className={`${field} w-28 h-11 px-3 text-base`}
                />
              </label>
            ))}
          </div>
        </div>

        <button type="submit" className="w-full h-13 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer active:opacity-90">
          {i18n.save}
        </button>
      </form>
    </Sheet>
  );
};
