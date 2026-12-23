import { Budget, Transaction } from '../types';

export function isSameMonth(date: string | Date, month: Date): boolean {
  const d = new Date(date);
  return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
}

export function monthTotals(transactions: Transaction[], month = new Date()) {
  let spent = 0;
  let earned = 0;
  const byCategory: Record<string, number> = {};
  for (const t of transactions) {
    if (!isSameMonth(t.date, month)) continue;
    const amount = Number(t.amount) || 0;
    if (t.type === 'income') earned += amount;
    if (t.type === 'expense') {
      spent += amount;
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + amount;
    }
  }
  return { spent, earned, byCategory };
}

/** What is left of the monthly budget and how much that is per remaining day, today included. */
export function budgetLeft(limit: number, spent: number, today = new Date()) {
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = lastDay - today.getDate() + 1;
  const left = limit - spent;
  return { left, daysLeft, perDay: Math.max(0, left) / daysLeft };
}

export type BudgetWarning = { categoryId: string | null; over: boolean };

/** Tells whether a new expense moved a budget past 80% or 100%. The most serious case wins. */
export function crossedBudget(budget: Budget, before: Transaction[], added: Transaction): BudgetWarning | null {
  if (added.type !== 'expense' || !isSameMonth(added.date, new Date())) return null;
  const { spent, byCategory } = monthTotals(before);
  const checks: Array<[string | null, number | undefined, number]> = [
    [null, budget.monthly, spent],
    [added.categoryId, budget.byCategory[added.categoryId], byCategory[added.categoryId] || 0],
  ];
  for (const share of [1, 0.8]) {
    for (const [categoryId, limit, was] of checks) {
      if (limit && was < limit * share && was + added.amount >= limit * share) {
        return { categoryId, over: share === 1 };
      }
    }
  }
  return null;
}
