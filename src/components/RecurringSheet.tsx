import React,{ useEffect,useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { Category, CreditCard, RecurringExpense } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { tt } from '../i18n/text';
import { CategoryStrip } from './CategoryStrip';
import { Coin } from './CategoryIcon';
import { Sheet } from './Sheet';

interface RecurringSheetProps {
  open: boolean;
  onClose: () => void;
  recurringExpenses: RecurringExpense[];
  categories: Category[];
  cards: CreditCard[];
  onAdd: (expense: Omit<RecurringExpense, 'id' | 'createdAt'>) => void;
  onUpdate: (expense: RecurringExpense) => void;
  onDelete: (id: string) => void;
}

const CASH = 'cash';
const field = 'w-full h-12 rounded-xl bg-gray-100 dark:bg-slate-800 px-4 text-base focus:outline-none focus:ring-2 focus:ring-blue-500';

export const RecurringSheet: React.FC<RecurringSheetProps> = ({ open, onClose, recurringExpenses, categories, cards, onAdd, onUpdate, onDelete }) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [editing, setEditing] = useState<RecurringExpense | 'new' | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [source, setSource] = useState(CASH);
  const [day, setDay] = useState(1);

  useEffect(() => {
    if (open) setEditing(null);
  }, [open]);

  const openForm = (item: RecurringExpense | 'new') => {
    const known = item === 'new' ? null : item;
    setTitle(known?.title || '');
    setAmount(known ? String(known.amount) : '');
    setCategoryId(known?.categoryId || (categories.some((c) => c.id === 'cat-bills') ? 'cat-bills' : categories[0]?.id));
    setSource(known ? (known.sourceType === 'credit_card' && known.cardId) || CASH : cards[0]?.id || CASH);
    setDay(known?.dayOfMonth || new Date().getDate());
    setEditing(item);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!title.trim() || !(value > 0)) return;
    const data = {
      title: title.trim(),
      amount: value,
      categoryId,
      sourceType: source === CASH ? ('cash_bank' as const) : ('credit_card' as const),
      cardId: source === CASH ? undefined : source,
      dayOfMonth: day,
    };
    if (editing === 'new') onAdd({ ...data, startDate: new Date().toISOString(), isActive: true });
    else if (editing) onUpdate({ ...editing, ...data });
    setEditing(null);
  };

  const active = recurringExpenses.filter((r) => r.isActive);
  const total = active.reduce((sum, r) => sum + Number(r.amount), 0);
  const templates = ['Netflix', 'Spotify', i18n.templateRent, i18n.templateInternet, i18n.templateElectricity, i18n.templateGym];

  if (editing) {
    return (
      <Sheet open={open} onClose={() => setEditing(null)} title={editing === 'new' ? i18n.addRecurringExpense : i18n.editRecurringExpense}>
        <form onSubmit={save} className="space-y-5">
          {editing === 'new' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5">
              {templates.map((name) => (
                <button key={name} type="button" onClick={() => setTitle(name)} className="h-11 px-4 rounded-full bg-gray-100 dark:bg-slate-800 text-[15px] font-medium whitespace-nowrap cursor-pointer">
                  {name}
                </button>
              ))}
            </div>
          )}
          <label className="block">
            <span className="block pb-1.5 text-sm text-gray-500 dark:text-slate-400">{tt('Name')}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block pb-1.5 text-sm text-gray-500 dark:text-slate-400">{i18n.amount} ({currency.symbol})</span>
              <input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required className={`${field} figure`} />
            </label>
            <label className="block relative">
              <span className="block pb-1.5 text-sm text-gray-500 dark:text-slate-400">{i18n.recurringDayOfMonth}</span>
              <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={`${field} figure appearance-none cursor-pointer`}>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 1}>{i + 1}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 absolute right-4 bottom-4 pointer-events-none" />
            </label>
          </div>
          {day > 28 && <p className="-mt-3 text-sm text-gray-500 dark:text-slate-400">{tt('Shorter months use their last day.')}</p>}
          <CategoryStrip categories={categories} value={categoryId} onChange={setCategoryId} />
          <label className="block relative">
            <span className="block pb-1.5 text-sm text-gray-500 dark:text-slate-400">{i18n.paymentSource}</span>
            <select value={source} onChange={(e) => setSource(e.target.value)} className={`${field} appearance-none cursor-pointer`}>
              <option value={CASH}>{i18n.cashBank}</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>{c.name} (•••• {c.last4})</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-4 bottom-4 pointer-events-none" />
          </label>
          <div className="flex gap-2">
            {editing !== 'new' && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editing.id);
                  setEditing(null);
                }}
                className="h-13 px-4 rounded-2xl flex items-center gap-2 text-[15px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-5 h-5" />
                {i18n.delete}
              </button>
            )}
            <button type="submit" className="flex-1 h-13 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer active:opacity-90">
              {i18n.save}
            </button>
          </div>
        </form>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={i18n.recurringExpenses}
      description={active.length ? tt('{amount} every month', { amount: formatCurrency(total) }) : i18n.recurringSubtitle}
    >
      {recurringExpenses.length === 0 && <p className="text-[15px] text-gray-600 dark:text-slate-300">{i18n.noRecurringDesc}</p>}
      <div>
        {[...recurringExpenses]
          .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.dayOfMonth - b.dayOfMonth)
          .map((r) => {
            const category = categories.find((c) => c.id === r.categoryId);
            return (
              <div key={r.id} className={`flex items-center gap-1 ${r.isActive ? '' : 'opacity-60'}`}>
                <button type="button" onClick={() => openForm(r)} className="flex-1 min-w-0 flex items-center gap-3 py-2.5 text-left cursor-pointer active:opacity-70">
                  <Coin icon={category?.icon || 'Coins'} color={category?.color || '#6f6577'} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold truncate">{r.title}</span>
                    <span className="block text-[13px] text-gray-500 dark:text-slate-400 truncate">
                      {r.isActive ? tt('Day {n}', { n: r.dayOfMonth }) : i18n.statusPaused}
                      {' · '}
                      {cards.find((c) => c.id === r.cardId)?.name || i18n.cashBank}
                    </span>
                  </span>
                  <span className="figure text-base font-semibold">{formatCurrency(r.amount)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ ...r, isActive: !r.isActive })}
                  className="h-11 w-20 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {r.isActive ? i18n.pause : i18n.resume}
                </button>
              </div>
            );
          })}
      </div>
      <button type="button" onClick={() => openForm('new')} className="w-full h-13 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer active:opacity-90">
        {i18n.addRecurringExpense}
      </button>
    </Sheet>
  );
};
