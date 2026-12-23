import React,{ useMemo,useState } from 'react';
import { Transaction } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale, tt } from '../i18n/text';
import { calculateInstallmentImpact, mergeInstallmentsBackToSingle, splitTransactionIntoInstallments } from '../utils/installments';
import { Sheet } from './Sheet';

interface InstallmentSheetProps {
  transaction: Transaction | null;
  allTransactions: Transaction[];
  onClose: () => void;
  onApply: (originalId: string, installments: Transaction[]) => void;
  onRevert: (groupId: string, single: Transaction, removedIds: string[]) => void;
}

const COUNTS = [2, 3, 4, 6, 9, 12];
const option = (on: boolean) =>
  `h-12 rounded-xl text-[15px] cursor-pointer ${on ? 'bg-blue-600 text-white font-semibold' : 'bg-gray-100 dark:bg-slate-800 font-medium'}`;

export const InstallmentSheet: React.FC<InstallmentSheetProps> = ({ transaction, allTransactions, onClose, onApply, onRevert }) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [count, setCount] = useState(3);
  const [nextMonth, setNextMonth] = useState(false);
  const [withInterest, setWithInterest] = useState('');

  const groupId = transaction?.installmentGroupId;
  const plan = useMemo(
    () => (groupId ? allTransactions.filter((t) => t.installmentGroupId === groupId).sort((a, b) => (a.installmentNumber || 0) - (b.installmentNumber || 0)) : []),
    [groupId, allTransactions],
  );
  const options = { installmentCount: count, startNextMonth: nextMonth, totalWithInterest: parseFloat(withInterest) || undefined };
  const preview = transaction && !groupId ? calculateInstallmentImpact(transaction.amount, transaction.date, options) : null;
  const month = (date: string) => new Date(date).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' });

  const line = (key: string | number, n: number | undefined, label: string, amount: number, note?: string) => (
    <div key={key} className="flex items-center gap-3 py-2 text-[15px]">
      <span className="figure w-6 text-gray-500 dark:text-slate-400">{n}</span>
      <span className="flex-1 font-medium">
        {label}
        {note && <span className="text-gray-500 dark:text-slate-400 font-normal"> · {note}</span>}
      </span>
      <span className="figure font-semibold">{formatCurrency(amount)}</span>
    </div>
  );

  if (groupId && plan.length) {
    const total = plan.reduce((sum, t) => sum + Number(t.amount), 0);
    const left = plan.filter((t) => new Date(t.date) > new Date());
    return (
      <Sheet
        open
        onClose={onClose}
        title={transaction!.note || tt('Installment plan')}
        description={tt('{amount} in {n} installments, {left} still to come', { amount: formatCurrency(total), n: plan.length, left: left.length })}
      >
        <div>{plan.map((t) => line(t.id, t.installmentNumber, month(t.date), t.amount, new Date(t.date) <= new Date() ? tt('charged') : undefined))}</div>
        <button
          type="button"
          onClick={() => {
            const merged = mergeInstallmentsBackToSingle(allTransactions, groupId);
            if (merged) onRevert(groupId, merged.singleTx, merged.removedIds);
            onClose();
          }}
          className="w-full h-13 rounded-2xl bg-gray-100 dark:bg-slate-800 text-base font-semibold cursor-pointer active:opacity-80"
        >
          {tt('Turn back into one expense')}
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={Boolean(transaction)}
      onClose={onClose}
      title={tt('Split into installments')}
      description={transaction ? `${transaction.note || i18n.expense}, ${formatCurrency(transaction.amount)}` : undefined}
    >
      <div className="grid grid-cols-6 gap-1.5">
        {COUNTS.map((n) => (
          <button key={n} type="button" onClick={() => setCount(n)} aria-pressed={count === n} aria-label={tt('{n} months', { n })} className={`figure ${option(count === n)}`}>
            {n}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => setNextMonth(false)} aria-pressed={!nextMonth} className={option(!nextMonth)}>{tt('Start this month')}</button>
        <button type="button" onClick={() => setNextMonth(true)} aria-pressed={nextMonth} className={option(nextMonth)}>{tt('Start next month')}</button>
      </div>
      <label className="flex items-center justify-between gap-3">
        <span className="text-[15px]">
          {tt('Total with interest')}
          <span className="block text-[13px] text-gray-500 dark:text-slate-400">{tt('Only if your bank adds some')}</span>
        </span>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={withInterest}
          onChange={(e) => setWithInterest(e.target.value)}
          placeholder={`${currency.symbol}${transaction?.amount ?? ''}`}
          className="figure w-32 h-12 rounded-xl bg-gray-100 dark:bg-slate-800 px-4 text-right text-base font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </label>
      {preview && (
        <div className="border-t border-gray-200 dark:border-slate-700 pt-2">
          {preview.schedule.map((s) => line(s.installmentNumber, s.installmentNumber, s.monthName, s.amount))}
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          onApply(transaction!.id, splitTransactionIntoInstallments(transaction!, options));
          onClose();
        }}
        className="w-full h-13 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer active:opacity-90"
      >
        {tt('Split into {n}', { n: count })}
      </button>
    </Sheet>
  );
};
