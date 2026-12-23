import { CreditCard, RecurringExpense, Transaction } from '../types';
import { calculateCardCycleInfo } from './storage';

export interface UpcomingItem {
  id: string;
  kind: 'recurring' | 'installment' | 'card';
  title: string;
  detail?: string;
  amount: number;
  date: Date;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function nextRecurringDate(item: RecurringExpense, today: Date): Date {
  const onMonth = (offset: number) => {
    const lastDay = new Date(today.getFullYear(), today.getMonth() + offset + 1, 0).getDate();
    return new Date(today.getFullYear(), today.getMonth() + offset, Math.min(item.dayOfMonth, lastDay));
  };
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const due = onMonth(0);
  return item.lastProcessedMonth === thisMonth || due < today ? onMonth(1) : due;
}

/** The amount on the last closed statement that has not been paid yet, with its due date. */
export function openStatement(card: CreditCard, transactions: Transaction[]) {
  const cycle = calculateCardCycleInfo(card, transactions);
  let amount = 0;
  for (const t of transactions) {
    if (t.creditCardId !== card.id) continue;
    if (t.type === 'card_payment') amount -= Number(t.amount) || 0;
    else if (t.type === 'expense' && new Date(t.date) < cycle.cycleStartDate) amount += Number(t.amount) || 0;
  }
  const due = startOfDay(cycle.cycleStartDate);
  due.setDate(due.getDate() - 1 + card.dueDayOffsetDays);
  return { amount: Math.max(0, Math.round(amount * 100) / 100), due };
}

/** Everything that will take money in the next days: recurring expenses, installments and card statements. */
export function upcomingPayments(
  recurring: RecurringExpense[],
  cards: CreditCard[],
  transactions: Transaction[],
  days = 31,
): UpcomingItem[] {
  const today = startOfDay(new Date());
  const end = new Date(today);
  end.setDate(end.getDate() + days);
  const items: UpcomingItem[] = [];

  for (const r of recurring) {
    if (r.isActive) items.push({ id: r.id, kind: 'recurring', title: r.title, amount: r.amount, date: nextRecurringDate(r, today) });
  }
  for (const t of transactions) {
    if (t.installmentGroupId && new Date(t.date) > new Date()) {
      items.push({
        id: t.id,
        kind: 'installment',
        title: t.note || '',
        detail: `${t.installmentNumber}/${t.installmentTotal}`,
        amount: t.amount,
        date: startOfDay(new Date(t.date)),
      });
    }
  }
  for (const card of cards) {
    const { amount, due } = openStatement(card, transactions);
    if (amount > 0) items.push({ id: card.id, kind: 'card', title: card.name, amount, date: due });
  }

  return items.filter((i) => i.date <= end).sort((a, b) => a.date.getTime() - b.date.getTime());
}

export interface Repeat {
  key: string;
  label: string;
  last: Transaction;
}

/** Expenses entered at least twice in the last 90 days with the same note, most frequent first. */
export function frequentExpenses(transactions: Transaction[], limit = 8): Repeat[] {
  const since = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const groups = new Map<string, { count: number; last: Transaction }>();
  for (const t of transactions) {
    const time = new Date(t.date).getTime();
    if (t.type !== 'expense' || !t.note || t.isRecurring || t.installmentGroupId || time < since || time > Date.now()) continue;
    const key = `${t.categoryId}|${t.note.trim().toLowerCase()}`;
    const group = groups.get(key);
    if (!group) groups.set(key, { count: 1, last: t });
    else groups.set(key, { count: group.count + 1, last: t.date > group.last.date ? t : group.last });
  }
  return [...groups.entries()]
    .filter(([, g]) => g.count > 1)
    .sort(([, a], [, b]) => b.count - a.count || b.last.date.localeCompare(a.last.date))
    .slice(0, limit)
    .map(([key, g]) => ({ key, label: g.last.note!, last: g.last }));
}
