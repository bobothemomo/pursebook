import React,{ useEffect,useMemo,useRef,useState } from 'react';
import { CalendarDays, Check, ChevronDown, CreditCard as CardIcon, Delete, Mic, Plus, Square, Wallet, X } from 'lucide-react';
import { Category, CreditCard, IncomeCategory, Transaction } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale, tt } from '../i18n/text';
import { frequentExpenses } from '../utils/upcoming';
import { useVoice } from '../utils/useVoice';
import { parseVoiceExpense } from '../utils/voiceParser';
import { Coin } from './CategoryIcon';

interface AddEntryViewProps {
  categories: Category[];
  incomeCategories: IncomeCategory[];
  cards: CreditCard[];
  transactions: Transaction[];
  onAddTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onAddCategory: () => void;
  onClose: () => void;
}

const CASH = 'cash';
const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0'];

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const AddEntryView: React.FC<AddEntryViewProps> = ({
  categories,
  incomeCategories,
  cards,
  transactions,
  onAddTransaction,
  onAddCategory,
  onClose,
}) => {
  const { t: i18n, formatCurrency, currency, lang } = useI18n();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-other');
  const [incomeId, setIncomeId] = useState(incomeCategories[0]?.id || 'inc-other');
  const [source, setSource] = useState(cards[0]?.id || CASH);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(''); // empty means now
  const [writing, setWriting] = useState(false); // the phone keyboard is open, so the keypad makes room for it
  const noteRef = useRef<HTMLInputElement>(null);

  const isIncome = type === 'income';
  const value = parseFloat(amount) || 0;
  const repeats = useMemo(() => frequentExpenses(transactions), [transactions]);

  const voice = useVoice((text) => {
    const parsed = parseVoiceExpense(text, categories, incomeCategories, cards, lang);
    if (parsed.amount > 0) setAmount(String(parsed.amount));
    setNote(parsed.note);
    if (parsed.type === 'income') {
      setType('income');
      setIncomeId(parsed.categoryId);
    } else {
      setType('expense');
      setCategoryId(parsed.categoryId);
      setSource(parsed.sourceType === 'credit_card' && cards.length > 0 ? parsed.creditCardId || cards[0].id : CASH);
    }
  });

  const press = (key: string) =>
    setAmount((prev) => {
      if (key === 'back') return prev.slice(0, -1);
      if (key === '.') return prev.includes('.') ? prev : `${prev || '0'}.`;
      if (/\.\d\d$/.test(prev) || prev.replace('.', '').length >= 9) return prev;
      return prev === '0' ? key : prev + key;
    });

  const save = () => {
    if (value <= 0) return;
    const onCard = !isIncome && source !== CASH;
    onAddTransaction({
      type,
      amount: value,
      categoryId: isIncome ? incomeId : categoryId,
      sourceType: onCard ? 'credit_card' : 'cash_bank',
      creditCardId: onCard ? source : undefined,
      date: (date ? new Date(date) : new Date()).toISOString(),
      note: note.trim() || undefined,
    });
    onClose();
  };

  // A real keyboard works too, for the web version.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = /^(INPUT|SELECT)$/.test((e.target as HTMLElement).tagName);
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') save();
      else if (typing) return;
      else if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === '.' || e.key === ',') press('.');
      else if (e.key === 'Backspace') press('back');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const repeat = (t: Transaction) => {
    setAmount(String(t.amount));
    setCategoryId(t.categoryId);
    setNote(t.note || '');
    setSource(t.sourceType === 'credit_card' && cards.some((c) => c.id === t.creditCardId) ? t.creditCardId! : CASH);
  };

  // Shown with grouping, but with the decimals exactly as typed.
  const [whole, decimals] = amount.split('.');
  const shown = `${Number(whole || 0).toLocaleString(currency.locale)}${decimals === undefined ? '' : `.${decimals}`}`;
  const dateLabel = date
    ? new Date(date).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })
    : i18n.today;

  const options = isIncome ? incomeCategories : categories;
  const selectedId = isIncome ? incomeId : categoryId;
  const pill = 'relative h-11 px-3.5 rounded-full bg-white/12 flex items-center gap-2 text-[15px] font-medium min-w-0';

  return (
    <div className="fixed inset-0 z-40 max-w-md mx-auto flex flex-col bg-gray-100 dark:bg-slate-950">
      <div className="bg-blue-600 text-white rounded-b-3xl px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label={tt('Close')} className="w-11 h-11 -ml-2 flex items-center justify-center rounded-full cursor-pointer active:bg-white/15">
            <X className="w-6 h-6" />
          </button>
          <div className="flex rounded-full bg-black/20 p-1" role="tablist">
            {(['expense', 'income'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={type === id}
                onClick={() => setType(id)}
                className={`h-9 px-5 rounded-full text-[15px] font-semibold cursor-pointer ${type === id ? 'bg-white text-gray-900' : 'text-white/85'}`}
              >
                {id === 'expense' ? i18n.expense : i18n.income}
              </button>
            ))}
          </div>
          <span className="w-9" />
        </div>

        <p className="figure text-center font-semibold leading-none pt-4 pb-3 text-[56px] truncate" aria-live="polite">
          <span className="text-coin text-[36px] align-[0.25em] mr-1">{currency.symbol}</span>
          <span className={value > 0 || amount ? '' : 'text-white/45'}>{shown}</span>
        </p>

        {(voice.listening || voice.error || voice.transcript) && (
          <div className="mb-3 rounded-2xl bg-black/20 px-4 py-3 text-[15px] flex items-start gap-3">
            <p className="flex-1">
              {voice.error || (voice.transcript ? `"${voice.transcript}"` : i18n.voiceListening)}
              {!voice.error && !voice.transcript && <span className="block text-sm text-white/75">{i18n.voiceTranscriptHint}</span>}
            </p>
            {!voice.listening && (
              <button type="button" onClick={voice.clear} aria-label={tt('Close')} className="w-8 h-8 -m-1 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <div className="flex gap-2">
          {!isIncome && (
            <label className={`${pill} max-w-[42%]`}>
              {source === CASH ? <Wallet className="w-4 h-4 shrink-0" /> : <CardIcon className="w-4 h-4 shrink-0" />}
              <span className="truncate">{cards.find((c) => c.id === source)?.name || i18n.cashBank}</span>
              <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                aria-label={i18n.paymentSource}
                className="absolute inset-0 opacity-0 cursor-pointer text-gray-900"
              >
                <option value={CASH}>{i18n.cashBank}</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} (•••• {c.last4})</option>
                ))}
              </select>
            </label>
          )}
          <label className={`${pill} shrink-0`}>
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>{dateLabel}</span>
            <input
              type="datetime-local"
              value={date || localInput(new Date())}
              onChange={(e) => setDate(e.target.value)}
              onClick={(e) => e.currentTarget.showPicker?.()}
              aria-label={i18n.dateTime}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
          <input
            ref={noteRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onFocus={() => setWriting(true)}
            onBlur={() => setWriting(false)}
            placeholder={i18n.note}
            aria-label={i18n.note}
            className="h-11 flex-1 min-w-0 px-4 rounded-full bg-white/12 text-[15px] placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-coin"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 py-4">
        {!isIncome && repeats.length > 0 && (
          <div className="-mx-4 px-4 mb-4 flex gap-2 overflow-x-auto no-scrollbar" aria-label={tt('Add again')}>
            {repeats.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => repeat(r.last)}
                className="h-11 px-4 rounded-full bg-white dark:bg-slate-800 flex items-center gap-2 text-sm whitespace-nowrap cursor-pointer active:opacity-70"
              >
                <span className="font-medium">{r.label}</span>
                <span className="figure text-gray-500 dark:text-slate-400">{formatCurrency(r.last.amount)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-4 gap-y-3 gap-x-1">
          {options.map((c) => {
            const selected = c.id === selectedId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => (isIncome ? setIncomeId(c.id) : setCategoryId(c.id))}
                aria-pressed={selected}
                className="flex flex-col items-center gap-1.5 min-w-0 cursor-pointer"
              >
                <span className={`rounded-full p-[3px] border-[3px] ${selected ? 'border-coin' : 'border-transparent'}`}>
                  <Coin icon={c.icon} color={c.color} size={46} />
                </span>
                <span className={`text-[13px] leading-tight text-center line-clamp-2 ${selected ? 'font-semibold' : 'text-gray-600 dark:text-slate-300'}`}>{c.name}</span>
              </button>
            );
          })}
          {!isIncome && (
            <button type="button" onClick={onAddCategory} className="flex flex-col items-center gap-1.5 cursor-pointer">
              <span className="m-[6px] w-[46px] h-[46px] rounded-full border-2 border-dashed border-gray-300 dark:border-slate-600 flex items-center justify-center text-gray-500 dark:text-slate-400">
                <Plus className="w-5 h-5" />
              </span>
              <span className="text-[13px] leading-tight text-gray-600 dark:text-slate-300">{i18n.newCategory}</span>
            </button>
          )}
        </div>
      </div>

      {!writing && (
        <div className="bg-white dark:bg-slate-850 rounded-t-3xl px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-4 grid-rows-4 gap-1.5 h-[232px] [grid-auto-flow:row]">
            {KEYS.map((key, i) => (
              <button
                key={key}
                type="button"
                onClick={() => press(key)}
                style={{ gridColumn: key === '0' ? '2 / span 2' : (i % 3) + 1, gridRow: Math.floor(i / 3) + 1 }}
                className="figure text-2xl font-medium rounded-2xl cursor-pointer active:bg-gray-200 dark:active:bg-slate-700 bg-gray-50 dark:bg-slate-800"
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              onClick={() => press('back')}
              aria-label={i18n.delete}
              style={{ gridColumn: 4, gridRow: 1 }}
              className="rounded-2xl flex items-center justify-center cursor-pointer active:bg-gray-200 dark:active:bg-slate-700 bg-gray-50 dark:bg-slate-800"
            >
              <Delete className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => (voice.listening ? voice.stop() : voice.start())}
              aria-label={voice.listening ? tt('Stop listening') : i18n.voiceRecordTitle}
              style={{ gridColumn: 4, gridRow: 2 }}
              className={`rounded-2xl flex items-center justify-center cursor-pointer ${voice.listening ? 'bg-blue-600 text-white' : 'bg-gray-50 dark:bg-slate-800 active:bg-gray-200 dark:active:bg-slate-700'}`}
            >
              {voice.listening ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-6 h-6" />}
            </button>
            <button
              type="button"
              onClick={save}
              disabled={value <= 0}
              style={{ gridColumn: 4, gridRow: '3 / span 2' }}
              className="rounded-2xl flex flex-col items-center justify-center gap-1 text-[15px] font-semibold cursor-pointer bg-coin text-gray-950 active:brightness-95 disabled:bg-gray-200 disabled:text-gray-500 dark:disabled:bg-slate-750 dark:disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <Check className="w-6 h-6" strokeWidth={2.5} />
              {i18n.save}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
