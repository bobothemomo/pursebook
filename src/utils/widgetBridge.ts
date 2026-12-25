import { tt } from '../i18n/text';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Category, Transaction } from '../types';

export interface WidgetBridgePlugin {
  requestMicrophone(): Promise<{ granted: boolean }>;
  getPendingTransactions(): Promise<{ transactions: any[] }>;
  clearPendingTransactions(): Promise<void>;
  syncCategories(options: { categories: Array<{ id: string; name: string }>; currency: string }): Promise<void>;
  saveFile(options: { name: string; content: string; type: string }): Promise<{ saved: boolean }>;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

/** Asks for the microphone on Android. A browser asks by itself when listening starts. */
export async function requestMicrophone(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  return (await WidgetBridge.requestMicrophone()).granted;
}

/**
 * Writes a file through the Android "Save as" screen.
 * Resolves to true when saved, false when the user cancels, and throws if writing fails.
 */
export async function saveFileNative(name: string, content: string, type = 'application/json'): Promise<boolean> {
  return (await WidgetBridge.saveFile({ name, content, type })).saved;
}

/**
 * Sends top 4 categories to Android SharedPreferences so the widget buttons
 * dynamically show the user's current categories.
 */
export async function syncCategoriesToWidget(categories: Category[], currency: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const top4 = categories.slice(0, 4).map((c) => ({
      id: c.id,
      name: c.name,
    }));
    await WidgetBridge.syncCategories({ categories: top4, currency });
  } catch (err) {
    console.warn('Failed to sync categories to widget:', err);
  }
}

/**
 * Checks for any transactions recorded from the home screen widget while the app was closed.
 * Adds them to the application state and clears the queue.
 */
export async function checkAndImportWidgetTransactions(
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void,
  showToast?: (message: string, type: 'success' | 'info' | 'error') => void
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;

  try {
    const res = await WidgetBridge.getPendingTransactions();
    if (!res || !res.transactions || res.transactions.length === 0) {
      return 0;
    }

    const txs = res.transactions;
    for (const rawTx of txs) {
      onAddTransaction({
        type: 'expense',
        amount: Number(rawTx.amount) || 0,
        categoryId: rawTx.categoryId || 'cat-other',
        sourceType: rawTx.sourceType === 'cash_bank' ? 'cash_bank' : 'credit_card',
        date: rawTx.date || new Date().toISOString(),
        note: rawTx.note || tt('Added from the widget'),
      });
    }

    await WidgetBridge.clearPendingTransactions();

    if (showToast && txs.length > 0) {
      showToast(tt('{n} transactions', { n: txs.length }), 'success');
    }

    return txs.length;
  } catch (err) {
    console.warn('Failed to import widget transactions:', err);
    return 0;
  }
}
