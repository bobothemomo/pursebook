import { dateLocale, percent, tt } from '../i18n/text';
import React,{ useState } from 'react';
import { CreditCard, Transaction, Category } from '../types';
import { calculateCardCycleInfo } from '../utils/storage';
import { useI18n } from '../i18n/I18nContext';
import { useBackHandler } from '../utils/backButton';
import { CreditCardPaymentModal } from './CreditCardPaymentModal';
import { AddCreditCardModal } from './AddCreditCardModal';
import { EditCreditCardModal } from './EditCreditCardModal';
import { DeleteCardConfirmModal } from './DeleteCardConfirmModal';
import { WalletCard } from './WalletCard';
import { Pencil, Trash2 } from 'lucide-react';
import { openStatement } from '../utils/upcoming';
import { CardFace } from './CardFace';

interface CreditCardsViewProps {
  cards: CreditCard[];
  transactions: Transaction[];
  categories: Category[];
  initialCashBalance?: number;
  onUpdateInitialBalance?: (newBalance: number) => void;
  onAddCard: (card: Omit<CreditCard, 'id'>) => void;
  onDeleteCard: (cardId: string, action: 'keep_records' | 'delete_all') => void;
  onAddPayment: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onUpdateCard: (card: CreditCard) => void;
}

export const CreditCardsView: React.FC<CreditCardsViewProps> = ({
  cards,
  transactions,
  categories,
  initialCashBalance = 0,
  onUpdateInitialBalance,
  onAddCard,
  onDeleteCard,
  onAddPayment,
  onUpdateCard,
}) => {
  const { t: i18n, formatCurrency } = useI18n();
  const [selectedCardForPayment, setSelectedCardForPayment] = useState<CreditCard | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [selectedCardForEdit, setSelectedCardForEdit] = useState<CreditCard | null>(null);
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [cardToDelete, setCardToDelete] = useState<CreditCard | null>(null);

  useBackHandler(() => {
    if (cardToDelete) {
      setCardToDelete(null);
      return;
    }
    if (showAddModal) {
      setShowAddModal(false);
      return;
    }
    if (showEditModal) {
      setShowEditModal(false);
      return;
    }
    if (selectedCardForPayment) {
      setSelectedCardForPayment(null);
      return;
    }
  }, Boolean(cardToDelete || showAddModal || showEditModal || selectedCardForPayment), 15);

  return (
    <div className="w-full max-w-lg mx-auto space-y-4 pb-8">
      {/* 1. WALLET (CASH AND BANK) */}
      <WalletCard
        transactions={transactions}
        initialCashBalance={initialCashBalance}
        onUpdateInitialBalance={onUpdateInitialBalance || (() => {})}
      />

      <section>
        <div className="flex items-center justify-between px-1 pb-1">
          <h2 className="text-lg font-semibold">{i18n.myCreditCards}</h2>
          <button type="button" onClick={() => setShowAddModal(true)} className="min-h-11 pl-4 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
            {i18n.addCard}
          </button>
        </div>

        {cards.length === 0 && (
          <div className="bg-white dark:bg-slate-850 rounded-3xl p-6 text-center">
            <p className="text-base font-semibold">{i18n.noSavedCardsDesc}</p>
            <p className="text-[15px] text-gray-500 dark:text-slate-400">{i18n.addFirstCard}</p>
          </div>
        )}

        <div className="space-y-3">
          {cards.map((card) => {
            const cycle = calculateCardCycleInfo(card, transactions);
            const used = Math.min(100, (cycle.totalUnpaidDebt / card.limit) * 100);
            const statement = openStatement(card, transactions);
            const day = (d: Date) => d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });

            return (
              <article key={card.id} className="bg-white dark:bg-slate-850 rounded-3xl p-4">
                <div className="flex gap-4">
                  <CardFace card={card} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between">
                      <h3 className="text-[15px] font-semibold truncate pt-0.5">{card.name}</h3>
                      <div className="flex -mt-2 -mr-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => { setSelectedCardForEdit(card); setShowEditModal(true); }}
                          aria-label={i18n.editCard}
                          className="w-10 h-10 flex items-center justify-center rounded-full text-gray-500 dark:text-slate-400 cursor-pointer active:bg-gray-100 dark:active:bg-slate-800"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardToDelete(card)}
                          aria-label={i18n.deleteCard}
                          className="w-10 h-10 flex items-center justify-center rounded-full text-gray-500 dark:text-slate-400 cursor-pointer active:bg-gray-100 dark:active:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="figure text-2xl font-semibold leading-tight">{formatCurrency(cycle.totalUnpaidDebt)}</p>
                    <p className="text-[13px] text-gray-500 dark:text-slate-400">{tt('{amount} left of the limit', { amount: formatCurrency(cycle.availableLimit) })}</p>
                  </div>
                </div>

                <div className="mt-3 h-1.5 rounded-full bg-gray-100 dark:bg-slate-750 overflow-hidden" role="img" aria-label={`${i18n.limitUsage} ${percent(used.toFixed(0))}`}>
                  <div className={`h-full rounded-full ${used > 80 ? 'bg-rose-500' : 'bg-blue-600 dark:bg-blue-400'}`} style={{ width: `${used}%` }} />
                </div>

                <div className="mt-3 flex items-end justify-between gap-3">
                  <div className="text-sm text-gray-600 dark:text-slate-300 space-y-0.5">
                    {statement.amount > 0 && (
                      <p className="font-semibold text-gray-900 dark:text-slate-100">
                        {tt('{amount} due on {date}', { amount: formatCurrency(statement.amount), date: day(statement.due) })}
                      </p>
                    )}
                    <p>{tt('{amount} on the next statement', { amount: formatCurrency(cycle.currentCycleExpenses) })}</p>
                    <p>{tt('Closes on {date}, {n} days left', { date: day(cycle.cutoffDate), n: cycle.daysUntilCutoff })}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCardForPayment(card)}
                    className="h-11 px-5 rounded-full bg-blue-600 text-white text-[15px] font-semibold shrink-0 cursor-pointer active:opacity-90"
                  >
                    {tt('Pay')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Payment Modal */}
      {selectedCardForPayment && (
        <CreditCardPaymentModal
          card={selectedCardForPayment}
          transactions={transactions}
          onClose={() => setSelectedCardForPayment(null)}
          onAddPayment={onAddPayment}
        />
      )}

      {/* Add Card Modal */}
      {showAddModal && (
        <AddCreditCardModal
          onClose={() => setShowAddModal(false)}
          onAddCard={onAddCard}
        />
      )}

      {/* Edit Card Modal */}
      {showEditModal && selectedCardForEdit && (
        <EditCreditCardModal
          card={selectedCardForEdit}
          onClose={() => { setShowEditModal(false); setSelectedCardForEdit(null); }}
          onUpdateCard={onUpdateCard}
        />
      )}

      {/* Delete Card Confirm Modal */}
      {cardToDelete && (
        <DeleteCardConfirmModal
          card={cardToDelete}
          transactionCount={transactions.filter(t => t.creditCardId === cardToDelete.id).length}
          onClose={() => setCardToDelete(null)}
          onConfirm={(action) => {
            onDeleteCard(cardToDelete.id, action);
            setCardToDelete(null);
          }}
        />
      )}
    </div>
  );
};
