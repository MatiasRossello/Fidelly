import type { StampIcon as StampIconKey } from "@fidelly/domain";
import {
  Coffee,
  Gift,
  Heart,
  IceCreamCone,
  PawPrint,
  Pizza,
  Scissors,
  Sparkles,
  Stamp,
  Star,
  type LucideIcon,
} from "lucide-react";

export const stampIconComponents: Record<StampIconKey, LucideIcon> = {
  stamp: Stamp,
  coffee: Coffee,
  star: Star,
  heart: Heart,
  scissors: Scissors,
  pizza: Pizza,
  ice_cream: IceCreamCone,
  paw: PawPrint,
  gift: Gift,
  sparkles: Sparkles,
};
