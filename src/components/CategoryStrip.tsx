import React from 'react';
import { Coin } from './CategoryIcon';

/** One scrolling row of coins to pick a category in a sheet. */
export const CategoryStrip: React.FC<{
  categories: Array<{ id: string; name: string; icon: string; color: string }>;
  value: string;
  onChange: (id: string) => void;
}> = ({ categories, value, onChange }) => (
  <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-5 px-5">
    {categories.map((c) => (
      <button key={c.id} type="button" onClick={() => onChange(c.id)} aria-pressed={value === c.id} className="w-[4.75rem] shrink-0 flex flex-col items-center gap-1 cursor-pointer">
        <span className={`rounded-full p-[3px] border-[3px] ${value === c.id ? 'border-coin' : 'border-transparent'}`}>
          <Coin icon={c.icon} color={c.color} size={42} />
        </span>
        <span className={`text-[13px] leading-tight text-center line-clamp-2 ${value === c.id ? 'font-semibold' : ''}`}>{c.name}</span>
      </button>
    ))}
  </div>
);
