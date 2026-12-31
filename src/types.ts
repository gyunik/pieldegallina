export type CategoryId =
  | 'todas'
  | 'titulares'
  | 'suplentes'
  | 'retro'
  | 'entrenamiento'
  | 'ninos';

export type GenderFit = 'Unisex' | 'Hombre' | 'Mujer' | 'Niños';

export type SilhouetteType =
  | 'tshirt'
  | 'oversized'
  | 'longsleeve'
  | 'hoodie'
  | 'tank'
  | 'polo';

export type JerseyPattern = 'sash' | 'sash-black' | 'tricolor' | 'solid';

export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL';

export interface ColorOption {
  id: string;
  name: string;
  hex: string;
  isLight?: boolean;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brandLine: string;
  category: Exclude<CategoryId, 'todas'>;
  fit: GenderFit;
  silhouette: SilhouetteType;
  pattern: JerseyPattern;
  image: string;
  fabric: string;
  gsm: number;
  composition: string;
  printReady: string[];
  basePriceArs: number;
  colors: ColorOption[];
  sizes: SizeCode[];
  badge?: string;
  rating: number;
  reviewsCount: number;
  description: string;
  isBestSeller?: boolean;
}

export interface CartItem {
  productId: string;
  colorId: string;
  size: SizeCode;
  quantity: number;
}

export interface VolumeTier {
  minQty: number;
  maxQty: number | null;
  discountPct: number;
  label: string;
}
