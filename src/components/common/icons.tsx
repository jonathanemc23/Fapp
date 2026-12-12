import {
  Baby, Banknote, Book, Briefcase, Car, Coffee, CreditCard, Dog, Dumbbell, Ellipsis, Film, Fuel, Gamepad2, Gift,
  GraduationCap, HeartPulse, House, Landmark, Laptop, Music, PiggyBank, Plane, Receipt, Repeat, Shirt, ShoppingBag,
  Smartphone, Sparkles, Store, TrendingUp, Bus, Utensils, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from 'lucide-react'

/** Icons available for categories and accounts, stored by name in the database. */
export const ICONS: Record<string, LucideIcon> = {
  house: House, utensils: Utensils, car: Car, bus: Bus, fuel: Fuel, 'heart-pulse': HeartPulse, film: Film,
  'gamepad-2': Gamepad2, music: Music, 'shopping-bag': ShoppingBag, shirt: Shirt, repeat: Repeat,
  'graduation-cap': GraduationCap, book: Book, plane: Plane, sparkles: Sparkles, coffee: Coffee, gift: Gift,
  smartphone: Smartphone, wifi: Wifi, zap: Zap, receipt: Receipt, baby: Baby, dog: Dog, dumbbell: Dumbbell,
  wrench: Wrench, briefcase: Briefcase, laptop: Laptop, 'trending-up': TrendingUp, store: Store,
  'piggy-bank': PiggyBank, wallet: Wallet, landmark: Landmark, 'credit-card': CreditCard, banknote: Banknote,
  ellipsis: Ellipsis,
}

export const ICON_NAMES = Object.keys(ICONS)

export const COLORS = [
  '#2563eb', '#0ea5e9', '#06b6d4', '#14b8a6', '#16a34a', '#65a30d', '#ca8a04', '#f97316',
  '#ef4444', '#ec4899', '#d946ef', '#a855f7', '#6366f1', '#64748b',
]

export function IconBadge({ icon, color, size = 'md' }: { icon: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = ICONS[icon] ?? Ellipsis
  const box = size === 'sm' ? 'size-8 rounded-lg' : size === 'lg' ? 'size-12 rounded-2xl' : 'size-10 rounded-xl'
  const ic = size === 'sm' ? 'size-4' : size === 'lg' ? 'size-6' : 'size-5'
  return (
    <span className={`grid shrink-0 place-items-center ${box}`} style={{ backgroundColor: `${color}1f`, color }}>
      <Icon className={ic} strokeWidth={2} />
    </span>
  )
}
