import { Category, CreditCard, IncomeCategory, InvestmentAsset, Transaction } from '../types';

export interface CsvLabels {
  header: string[];
  types: Record<Transaction['type'], string>;
  cash: string;
}

// A leading =, +, - or @ would run as a formula in a spreadsheet, so text cells get an apostrophe.
const cell = (value: string | number) => {
  const text = typeof value === 'string' && /^[=+\-@\t]/.test(value) ? `'${value}` : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** One row per entry, newest first. The byte order mark lets Excel read the accents. */
export function transactionsToCsv(
  transactions: Transaction[],
  data: { categories: Category[]; incomeCategories: IncomeCategory[]; investmentAssets: InvestmentAsset[]; cards: CreditCard[] },
  currency: string,
  labels: CsvLabels,
): string {
  const names = new Map<string, string>(
    [...data.categories, ...data.incomeCategories, ...data.investmentAssets, ...data.cards].map((x) => [x.id, x.name]),
  );
  const pad = (n: number) => String(n).padStart(2, '0');
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => {
      const d = new Date(t.date);
      const out = t.type === 'income' || t.type === 'investment_withdraw' ? 1 : -1;
      return [
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        labels.types[t.type],
        names.get(t.investmentAssetId || t.categoryId) || '',
        (Number(t.amount) * out).toFixed(2),
        currency,
        t.sourceType === 'credit_card' ? names.get(t.creditCardId || '') || '' : labels.cash,
        t.note || '',
      ];
    })
    // amounts stay plain numbers, everything else is text
    .map((row) => row.map((value, i) => (i === 4 ? value : cell(value))).join(','));
  return `\uFEFF${[labels.header.map(cell).join(','), ...rows].join('\r\n')}\r\n`;
}
