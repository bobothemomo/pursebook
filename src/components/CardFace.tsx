import React from 'react';
import { CreditCard } from '../types';
import { cardColor } from '../utils/cardColors';

const NETWORKS = { visa: 'Visa', mastercard: 'Mastercard', troy: 'Troy', amex: 'Amex' };

/** The front of a bank card, small enough to sit in a list. */
export const CardFace: React.FC<{ card: Pick<CreditCard, 'name' | 'cardNetwork' | 'last4' | 'color'> }> = ({ card }) => (
  <div
    className="w-[7.75rem] aspect-[1.586] shrink-0 rounded-xl p-2.5 text-white flex flex-col justify-between"
    style={{ backgroundColor: cardColor(card.color) }}
  >
    <div className="flex items-start justify-between">
      <svg viewBox="0 0 24 18" className="w-6" aria-hidden="true">
        <rect width="24" height="18" rx="3.5" fill="var(--color-coin)" />
        <path d="M0 6h8v6H0M24 6h-8v6h8M12 0v6M12 12v6" fill="none" stroke="#00000055" />
      </svg>
      <span className="text-[11px] font-medium">{NETWORKS[card.cardNetwork]}</span>
    </div>
    <span className="figure text-sm tracking-wide">•••• {card.last4}</span>
  </div>
);
