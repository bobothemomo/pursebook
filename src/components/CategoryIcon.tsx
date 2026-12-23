import React from 'react';
import {
  ArrowUpRight,
  Banknote,
  Briefcase,
  Car,
  CircleDot,
  Coffee,
  Coins,
  CreditCard,
  DollarSign,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Music,
  PieChart,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Ticket,
  TrendingUp,
  Utensils,
  Wine,
  Wrench,
} from 'lucide-react';

// Listed by name so the build does not carry the whole icon library.
const ICONS: Record<string, React.ElementType> = {
  ArrowUpRight, Banknote, Briefcase, Car, CircleDot, Coffee, Coins, CreditCard, DollarSign, Dumbbell, Film, Fuel, Gamepad2, Gift, Globe,
  GraduationCap, HeartPulse, Home, Laptop, Music, PieChart, Plane, Receipt, Shirt, ShoppingBag, Smartphone, Sparkles, Tag, Ticket, TrendingUp,
  Utensils, Wine, Wrench,
};

interface CategoryIconProps {
  name: string;
  className?: string;
  size?: number;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = '', size = 20 }) => {
  const Icon = ICONS[name] || CircleDot;
  return <Icon className={className} size={size} />;
};

/** A category drawn as a coin, with the rim a real coin has. */
export const Coin: React.FC<{ icon: string; color: string; size?: number; className?: string }> = ({ icon, color, size = 38, className = '' }) => (
  <span
    className={`relative inline-flex items-center justify-center rounded-full text-white shrink-0 ${className}`}
    style={{ width: size, height: size, backgroundColor: color }}
  >
    <span className="absolute rounded-full border-[1.5px] border-white/40" style={{ inset: Math.round(size * 0.07) }} />
    <CategoryIcon name={icon} size={Math.round(size * 0.46)} />
  </span>
);

export const AVAILABLE_ICONS = [
  'Utensils', 'ShoppingBag', 'Coffee', 'Wine', 'Car', 'Fuel', 'Plane', 'Home', 'Receipt', 'Wrench', 'Smartphone', 'Laptop', 'Shirt', 'HeartPulse',
  'Dumbbell', 'Gamepad2', 'Film', 'Music', 'Ticket', 'Gift', 'GraduationCap', 'Briefcase', 'Globe', 'Coins', 'Sparkles',
];
