import React from 'react';
import { Category, CreditCard, IncomeCategory, InvestmentAsset, Transaction } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { dateLocale } from '../i18n/text';
import { Coin } from './CategoryIcon';

export interface Lookups {
  categories: Category[];
  incomeCategories: IncomeCategory[];
  investmentAssets: InvestmentAsset[];
  cards: CreditCard[];
}

interface TransactionRowProps extends Lookups {
  transaction: Transaction;
  /** Rows under a day heading show the time, others show the day. */
  when?: 'time' | 'day';
  onOpen?: (transaction: Transaction) => void;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction: t,
  categories,
  incomeCategories,
  investmentAssets,
  cards,
  when = 'time',
  onOpen,
}) => {
  const { t: i18n, formatCurrency } = useI18n();
  const card = cards.find((c) => c.id === t.creditCardId);
  const asset = investmentAssets.find((a) => a.id === t.investmentAssetId);
  const moneyIn = t.type === 'income' || t.type === 'investment_withdraw';

  const kind = {
    expense: () => {
      const c = categories.find((x) => x.id === t.categoryId);
      return { name: c?.name || i18n.expense, icon: c?.icon || 'Coins', color: c?.color || '#7a6d80' };
    },
    income: () => {
      const c = incomeCategories.find((x) => x.id === t.categoryId);
      return { name: c?.name || i18n.income, icon: c?.icon || 'Banknote', color: c?.color || '#1c7a48' };
    },
    card_payment: () => ({ name: i18n.cardPayment, icon: 'CreditCard', color: 'var(--color-blue-600)' }),
    investment_deposit: () => ({ name: asset ? `${asset.name} (${i18n.invBuy})` : i18n.investCash, icon: 'TrendingUp', color: asset?.color || '#7a6d80' }),
    investment_withdraw: () => ({ name: asset ? `${asset.name} (${i18n.invSell})` : i18n.withdrawCashTitle, icon: 'TrendingUp', color: asset?.color || '#7a6d80' }),
  }[t.type]();

  const date = new Date(t.date);
  const details = [
    t.note ? kind.name : null,
    card ? card.name : i18n.cashBank,
    when === 'time'
      ? date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })
      : date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }),
    t.installmentTotal ? `${t.installmentNumber}/${t.installmentTotal}` : null,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={() => onOpen?.(t)}
      disabled={!onOpen}
      className="w-full flex items-center gap-3 py-2.5 text-left cursor-pointer disabled:cursor-default active:opacity-70 transition-opacity"
    >
      <Coin icon={kind.icon} color={kind.color} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold leading-snug truncate">{t.note || kind.name}</span>
        <span className="block text-[13px] text-gray-500 dark:text-slate-400 truncate">{details.join(' · ')}</span>
      </span>
      <span className={`figure text-base font-semibold shrink-0 ${moneyIn ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
        {moneyIn ? '+' : ''}
        {formatCurrency(t.amount)}
      </span>
    </button>
  );
};
