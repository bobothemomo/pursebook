import React,{ useState } from 'react';
import { CreditCard } from '../types';
import { X, Pencil } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { CARD_COLORS, cardColor } from '../utils/cardColors';

interface EditCreditCardModalProps {
  card: CreditCard;
  onClose: () => void;
  onUpdateCard: (card: CreditCard) => void;
}

export const EditCreditCardModal: React.FC<EditCreditCardModalProps> = ({ card, onClose, onUpdateCard }) => {
  const { t: i18n } = useI18n();
  const [name, setName] = useState(card.name);
  const [cardNetwork, setCardNetwork] = useState(card.cardNetwork);
  const [last4, setLast4] = useState(card.last4);
  const [limit, setLimit] = useState(card.limit.toString());
  const [cutoffDay, setCutoffDay] = useState(card.cutoffDay);
  const [dueDayOffsetDays, setDueDayOffsetDays] = useState(card.dueDayOffsetDays);
  const [color, setColor] = useState(cardColor(card.color));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const updated: CreditCard = {
      ...card,
      name: name.trim(),
      cardNetwork,
      last4: last4.trim() || card.last4,
      limit: parseFloat(limit) || card.limit,
      cutoffDay: Number(cutoffDay),
      dueDayOffsetDays: Number(dueDayOffsetDays),
      color,
    };
    onUpdateCard(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
      <div className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div>
              <h3 className="font-semibold text-xl text-gray-900 dark:text-slate-100 leading-tight">{i18n.editCreditCard}</h3>
              <p className="text-[15px] text-gray-500 dark:text-slate-400">{i18n.updateCardInfo}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-11 h-11 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.cardNameBank}</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.cardType}</label>
              <select value={cardNetwork} onChange={e => setCardNetwork(e.target.value as any)} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none">
                <option value="mastercard">Mastercard</option>
                <option value="visa">Visa</option>
                <option value="troy">Troy</option>
                <option value="amex">Amex</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.last4Digits}</label>
              <input type="text" maxLength={4} value={last4} onChange={e => setLast4(e.target.value)} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.cardLimit}</label>
            <input type="number" value={limit} onChange={e => setLimit(e.target.value)} required className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.cutoffDayLabel}</label>
              <select value={cutoffDay} onChange={e => setCutoffDay(Number(e.target.value))} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none">
                {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                  <option key={day} value={day}>{i18n.everyMonth} {day}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.lastPayment}</label>
              <select value={dueDayOffsetDays} onChange={e => setDueDayOffsetDays(Number(e.target.value))} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 focus:border-blue-600 dark:focus:border-blue-500 rounded-2xl py-2.5 px-3 text-[15px] text-gray-800 dark:text-slate-100 focus:outline-none">
                {[7, 10, 12, 15, 20, 21, 25].map((n) => (
                  <option key={n} value={n}>{n} {i18n.days}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[15px] font-semibold text-gray-400 dark:text-slate-400">{i18n.cardTheme}</label>
            <div className="flex gap-3">
              {CARD_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={i18n.cardTheme}
                  aria-pressed={color === c}
                  className={`w-12 h-12 rounded-full cursor-pointer ${color === c ? 'ring-3 ring-coin ring-offset-2 ring-offset-white dark:ring-offset-slate-850' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <button type="submit" className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold text-base flex items-center justify-center gap-2 transition-all cursor-pointer">
            <Pencil className="w-4 h-4" />
            <span>{i18n.updateCard}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
