import { VolumeTier } from '../types';

export const VOLUME_TIERS: VolumeTier[] = [
  { minQty: 1, maxQty: 5, discountPct: 0, label: '1 - 5 un.' },
  { minQty: 6, maxQty: 11, discountPct: 10, label: '6 - 11 un.' },
  { minQty: 12, maxQty: 29, discountPct: 20, label: '12 - 29 un.' },
  { minQty: 30, maxQty: 49, discountPct: 28, label: '30 - 49 un.' },
  { minQty: 50, maxQty: null, discountPct: 35, label: '50+ un.' },
];

export function getTierForQuantity(quantity: number): VolumeTier {
  const safeQty = Math.max(1, quantity);
  for (let i = VOLUME_TIERS.length - 1; i >= 0; i--) {
    if (safeQty >= VOLUME_TIERS[i].minQty) {
      return VOLUME_TIERS[i];
    }
  }
  return VOLUME_TIERS[0];
}

export function getUnitPriceForQuantity(basePriceArs: number, quantity: number): number {
  const tier = getTierForQuantity(quantity);
  return Math.round(basePriceArs * (1 - tier.discountPct / 100));
}

export function getLowestWholesalePrice(basePriceArs: number): number {
  const maxTier = VOLUME_TIERS[VOLUME_TIERS.length - 1];
  return Math.round(basePriceArs * (1 - maxTier.discountPct / 100));
}

export function formatArs(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(amount);
}
