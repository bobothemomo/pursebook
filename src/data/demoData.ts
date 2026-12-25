import { CreditCard, InvestmentAsset, InvestmentTransaction, RecurringExpense, Transaction } from '../types';
import {
  saveBudget,
  saveCards,
  saveInitialCashBalance,
  saveInvestmentAssets,
  saveInvestmentTransactions,
  saveRecurringExpenses,
  saveTransactions,
} from '../utils/storage';
import { DEFAULT_INVESTMENT_ASSETS } from './initialData';

const SEEDED_KEY = 'pursebook_demo_2';
const OLD_SEEDED_KEY = 'pursebook_demo_seeded';
const MONTHS = 5;

type Entry = [day: number, amount: number, categoryId: string, source: 'cash' | 'card-main' | 'card-travel', note: string];

// Every month gets these entries, with amounts that drift a little from month to month.
const MONTHLY: Entry[] = [
  [1, 64.2, 'cat-groceries', 'card-main', 'Weekly groceries'],
  [2, 4.75, 'cat-coffee', 'cash', 'Flat white'],
  [3, 45, 'cat-transport', 'card-main', 'Monthly bus pass'],
  [4, 32.5, 'cat-food', 'card-main', 'Dinner with Maya'],
  [6, 88.4, 'cat-bills', 'cash', 'Electricity'],
  [8, 71.15, 'cat-groceries', 'card-main', 'Weekly groceries'],
  [9, 26, 'cat-entertainment', 'card-travel', 'Cinema'],
  [11, 18.9, 'cat-food', 'cash', 'Lunch'],
  [12, 59.99, 'cat-clothing', 'card-main', 'Running shirt'],
  [14, 35, 'cat-care', 'cash', 'Haircut'],
  [15, 58.7, 'cat-groceries', 'card-main', 'Weekly groceries'],
  [17, 5.5, 'cat-coffee', 'card-main', 'Coffee and a cookie'],
  [18, 42.3, 'cat-transport', 'card-travel', 'Train to the coast'],
  [20, 47.8, 'cat-food', 'card-travel', 'Seafood place'],
  [22, 66.35, 'cat-groceries', 'card-main', 'Weekly groceries'],
  [24, 24, 'cat-events', 'card-travel', 'Museum tickets'],
  [26, 29.9, 'cat-gifts', 'cash', 'Birthday present'],
  [28, 14.2, 'cat-food', 'cash', 'Takeaway'],
];

/** Fills an empty app with sample data for the web preview. Runs once and only replaces the sample data of version 1. */
export function seedDemoData() {
  const hasOwnData = localStorage.getItem('pursebook_transactions_v5') && !localStorage.getItem(OLD_SEEDED_KEY);
  if (localStorage.getItem(SEEDED_KEY) || hasOwnData) return;

  const now = new Date();
  const at = (monthsAgo: number, day: number, hour = 12) =>
    new Date(now.getFullYear(), now.getMonth() - monthsAgo, day, hour, 15);

  const cards: CreditCard[] = [
    { id: 'card-main', name: 'Everyday Card', cardNetwork: 'visa', last4: '4821', limit: 4000, cutoffDay: 20, dueDayOffsetDays: 10, color: '#5c1f50' },
    { id: 'card-travel', name: 'Travel Card', cardNetwork: 'mastercard', last4: '7306', limit: 2500, cutoffDay: 5, dueDayOffsetDays: 12, color: '#10513d' },
  ];

  const transactions: Transaction[] = [];
  const add = (date: Date, tx: Omit<Transaction, 'id' | 'date' | 'createdAt'>) => {
    if (date > now) return;
    const iso = date.toISOString();
    transactions.push({ ...tx, id: `demo-${transactions.length + 1}`, date: iso, createdAt: iso });
  };

  for (let monthsAgo = MONTHS - 1; monthsAgo >= 0; monthsAgo--) {
    add(at(monthsAgo, 1, 9), { type: 'income', amount: 3200, categoryId: 'inc-salary', sourceType: 'cash_bank', note: 'Salary' });
    if (monthsAgo % 2 === 0) {
      add(at(monthsAgo, 13), { type: 'income', amount: 420, categoryId: 'inc-freelance', sourceType: 'cash_bank', note: 'Logo design' });
    }
    add(at(monthsAgo, 2, 9), { type: 'expense', amount: 1150, categoryId: 'cat-bills', sourceType: 'cash_bank', note: 'Rent' });

    MONTHLY.forEach(([day, amount, categoryId, source, note], index) => {
      const drift = 1 + (((index * 7 + monthsAgo * 5) % 9) - 4) / 25;
      add(at(monthsAgo, day, 9 + (index % 10)), {
        type: 'expense',
        amount: Math.round(amount * drift * 100) / 100,
        categoryId,
        sourceType: source === 'cash' ? 'cash_bank' : 'credit_card',
        creditCardId: source === 'cash' ? undefined : source,
        note,
      });
    });

  }

  // A laptop bought last month in six installments, four of them still to come
  for (let n = 1; n <= 6; n++) {
    transactions.push({
      id: `demo-laptop-${n}`,
      type: 'expense',
      amount: 150,
      categoryId: 'cat-electronics',
      sourceType: 'credit_card',
      creditCardId: 'card-main',
      note: 'Laptop',
      date: at(2 - n, 1, 8).toISOString(),
      createdAt: at(1, 1, 8).toISOString(),
      installmentGroupId: 'demo-laptop',
      installmentNumber: n,
      installmentTotal: 6,
      originalTransactionAmount: 900,
    });
  }

  // Every statement is paid on its due date, up to today
  for (const card of cards) {
    let paid = 0;
    for (let monthsAgo = MONTHS - 1; monthsAgo >= 0; monthsAgo--) {
      const cutoff = at(monthsAgo, card.cutoffDay + 1, 0);
      const due = at(monthsAgo, card.cutoffDay + card.dueDayOffsetDays, 10);
      const owed = transactions
        .filter((t) => t.type === 'expense' && t.creditCardId === card.id && new Date(t.date) < cutoff)
        .reduce((sum, t) => sum + t.amount, 0);
      const amount = Math.round((owed - paid) * 100) / 100;
      if (amount <= 0 || due > now) continue;
      paid += amount;
      add(due, { type: 'card_payment', amount, categoryId: 'card_payment', sourceType: 'cash_bank', creditCardId: card.id });
    }
  }

  const holdings: Record<string, { invested: number; value: number }> = {
    'inv-stocks': { invested: 1200, value: 1318 },
    'inv-gold': { invested: 600, value: 641 },
  };
  const investmentTransactions: InvestmentTransaction[] = [];
  const assets: InvestmentAsset[] = DEFAULT_INVESTMENT_ASSETS.map((asset) => {
    const holding = holdings[asset.id];
    if (!holding) return asset;
    const date = at(2, 10);
    add(date, { type: 'investment_deposit', amount: holding.invested, categoryId: 'investment', sourceType: 'cash_bank', investmentAssetId: asset.id, note: asset.name });
    investmentTransactions.push({
      id: `demo-${asset.id}`,
      assetId: asset.id,
      type: 'deposit',
      amount: holding.invested,
      currentValuation: holding.invested,
      date: date.toISOString(),
      createdAt: date.toISOString(),
    });
    return { ...asset, investedAmount: holding.invested, currentValue: holding.value };
  });

  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const startDate = at(MONTHS - 1, 1).toISOString();
  const recurring: RecurringExpense[] = [
    { id: 'demo-rec-1', title: 'Streaming', amount: 15.49, categoryId: 'cat-bills', sourceType: 'credit_card', cardId: 'card-main', dayOfMonth: 7, startDate, lastProcessedMonth: thisMonth, isActive: true, createdAt: startDate },
    { id: 'demo-rec-2', title: 'Gym Membership', amount: 39, categoryId: 'cat-care', sourceType: 'credit_card', cardId: 'card-main', dayOfMonth: 16, startDate, lastProcessedMonth: thisMonth, isActive: true, createdAt: startDate },
  ];

  transactions.sort((a, b) => b.date.localeCompare(a.date));
  saveCards(cards);
  saveTransactions(transactions);
  saveInvestmentAssets(assets);
  saveInvestmentTransactions(investmentTransactions);
  saveRecurringExpenses(recurring);
  saveInitialCashBalance(1800);
  saveBudget({ monthly: 2400, byCategory: { 'cat-groceries': 320, 'cat-food': 120, 'cat-transport': 110, 'cat-coffee': 25 } });
  localStorage.setItem(SEEDED_KEY, '1');
}
