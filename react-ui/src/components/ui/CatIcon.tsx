import {
  Banknote, Bike, BookOpen, Briefcase, Bus, Car, Clapperboard, Coffee,
  Coins, CreditCard, Dog, Dumbbell, Fuel, Gamepad2, Gift, HeartPulse,
  House, Laptop, Music, PiggyBank, Pill, Plane, Shirt, ShoppingBag,
  ShoppingCart, Sparkles, TrainFront, UtensilsCrossed, Wallet, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Icon } from './Icon';

/**
 * Category icon renderer. Sprite names (`i-food`, from SVGSprite)
 * render via <use>; Lucide names (plain component name, e.g. `Car`)
 * render the Lucide component. Unknown names fall back to Coins.
 */
const LUCIDE: Record<string, LucideIcon> = {
  Banknote, Bike, BookOpen, Briefcase, Bus, Car, Clapperboard, Coffee,
  Coins, CreditCard, Dog, Dumbbell, Fuel, Gamepad2, Gift, HeartPulse,
  House, Laptop, Music, PiggyBank, Pill, Plane, Shirt, ShoppingBag,
  ShoppingCart, Sparkles, TrainFront, UtensilsCrossed, Wallet, Wrench,
};

/** Picker choices (Lucide component names as stored in CategoryConfig.icon). */
export const CATEGORY_ICONS: string[] = [
  'Car', 'Bus', 'TrainFront', 'Plane', 'Bike', 'Fuel',
  'Coffee', 'UtensilsCrossed', 'ShoppingBag', 'ShoppingCart', 'Gift',
  'Clapperboard', 'Gamepad2', 'Music', 'Dumbbell', 'Dog',
  'HeartPulse', 'Pill', 'Briefcase', 'Wallet', 'PiggyBank',
  'Banknote', 'Coins', 'CreditCard', 'House', 'BookOpen',
  'Laptop', 'Shirt', 'Wrench', 'Sparkles',
];

export function CatIcon({ name, size = 20 }: { name: string; size?: number }) {
  if (name.startsWith('i-')) {
    return <Icon name={name} size={size} />;
  }
  const C = LUCIDE[name] ?? Coins;
  return <C size={size} className="ic" strokeWidth={1.7} />;
}
