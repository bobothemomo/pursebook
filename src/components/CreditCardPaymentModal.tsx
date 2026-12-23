import React,{ useState } from 'react';
import { CreditCard, Transaction } from '../types';
import { X, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { tt } from '../i18n/text';
import { openStatement } from '../utils/upcoming';
import { calculateCardCycleInfo } from '../utils/storage';

interface CreditCardPaymentModalProps {
  card: CreditCard;
  transactions: Transaction[];
  onClose: () => void;
  onAddPayment: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => void;
}

export const CreditCardPaymentModal: React.FC<CreditCardPaymentModalProps> = ({
  card,
  transactions,
  onClose,
  onAddPayment,
}) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const cycleInfo = calculateCardCycleInfo(card, transactions);
  const statement = openStatement(card, transactions).amount;
  const asText = (value: number) => String(Math.round(value * 100) / 100);
  
  // The open statement is what has to be paid now, otherwise the whole debt
  const [amountStr, setAmountStr] = useState<string>(asText(statement || cycleInfo.totalUnpaidDebt));
  const [note, setNote] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().slice(0, 10));

  const amountNumber = parseFloat(amountStr) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amountNumber || amountNumber <= 0) return;

    onAddPayment({
      type: 'card_payment',
      amount: amountNumber,
      categoryId: 'cat-other',
      sourceType: 'cash_bank', // Card payments are made via cash/bank account
      creditCardId: card.id,
      date: new Date(paymentDate).toISOString(),
      note: note.trim() || undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
      <div className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div>
              <h3 className="font-semibold text-xl text-gray-900 dark:text-slate-100 leading-tight">{i18n.enterCardPayment}</h3>
              <p className="text-[15px] text-gray-500 dark:text-slate-400">{card.name} (••• {card.last4})</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Card Current Status Box */}
        <div className="bg-gray-50 dark:bg-slate-800/80 rounded-2xl p-4 border border-gray-200/80 dark:border-slate-700 space-y-3">
          <div className="flex justify-between items-center text-[15px] text-gray-600 dark:text-slate-300">
            <span>{i18n.currentTotalDebt}:</span>
            <span className="font-semibold text-blue-600 dark:text-blue-400 text-base">
              {formatCurrency(cycleInfo.totalUnpaidDebt)}
            </span>
          </div>

          <div className="flex justify-between items-center text-[15px] text-gray-600 dark:text-slate-300 border-t border-gray-200/60 dark:border-slate-700 pt-2">
            <span>{i18n.periodExpenses}:</span>
            <span className="font-semibold text-gray-800 dark:text-slate-200">
              {formatCurrency(cycleInfo.currentCycleExpenses)}
            </span>
          </div>

          <div className="flex justify-between items-center text-[15px] text-gray-600 dark:text-slate-300 border-t border-gray-200/60 dark:border-slate-700 pt-2">
            <span>{i18n.paymentsMade}:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              -{formatCurrency(cycleInfo.currentCyclePayments)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Preset Buttons */}
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
              {i18n.amountShortcuts}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAmountStr(asText(cycleInfo.totalUnpaidDebt))}
                className="bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-[15px] font-medium py-2 px-3 rounded-2xl border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-slate-200 text-left transition-colors cursor-pointer"
              >
                <div className="text-[13px] text-gray-400 dark:text-slate-400 font-semibold">{i18n.payAllDebt}</div>
                <div className="font-semibold text-blue-600 dark:text-blue-400">{formatCurrency(cycleInfo.totalUnpaidDebt)}</div>
              </button>

              <button
                type="button"
                onClick={() => setAmountStr(asText(statement))}
                className="bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-[15px] font-medium py-2 px-3 rounded-2xl border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-slate-200 text-left transition-colors cursor-pointer"
              >
                <div className="text-[13px] text-gray-400 dark:text-slate-400 font-semibold">{tt('Statement due')}</div>
                <div className="font-semibold text-indigo-600 dark:text-indigo-400">{formatCurrency(statement)}</div>
              </button>
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
              {i18n.paidAmount} ({currency.symbol})
            </label>
            <div className="relative">
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                required
                className="w-full bg-gray-50 dark:bg-slate-800 border-2 border-blue-600/80 focus:border-blue-600 rounded-2xl py-3 px-4 text-2xl font-semibold text-gray-900 dark:text-slate-100 focus:outline-none"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 font-semibold text-blue-600 dark:text-blue-400 text-xl">
                {currency.symbol}
              </span>
            </div>
          </div>

          {/* Payment Date */}
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
              {i18n.paymentDate}
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">
              {i18n.note}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={!amountNumber || amountNumber <= 0}
            className={`w-full py-3.5 px-4 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 transition-all ${
 amountNumber > 0
 ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer '
 : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-600 cursor-not-allowed'
 }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{i18n.savePayment}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
