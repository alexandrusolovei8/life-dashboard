import {
  Bus,
  CircleEllipsis,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  ShoppingBag,
  Ticket,
  Utensils,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  food: Utensils,
  transport: Bus,
  housing: Home,
  leisure: Ticket,
  travel: Plane,
  health: HeartPulse,
  education: GraduationCap,
  shopping: ShoppingBag,
  other: CircleEllipsis,
};

export function CategoryIcon({ category, size = 16 }: { category: string; size?: number }) {
  const Icon = ICONS[category] ?? CircleEllipsis;
  return <Icon aria-hidden size={size} strokeWidth={1.75} />;
}
