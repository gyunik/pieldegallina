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
  isActive?: boolean;
  /** Mapa `${colorId}::${size}` -> unidades disponibles */
  stockByVariant: Record<string, number>;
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

export type ShippingZone = 'retiro' | 'amba' | 'interior';
export type PaymentMethod = 'transferencia' | 'mercadopago';
export type OrderStatus = 'pendiente' | 'pagado' | 'enviado' | 'cancelado';

export interface CheckoutCustomer {
  name: string;
  phone: string;
  email: string;
}

export interface CreateOrderResult {
  order_id: string;
  order_number: number;
  total_ars: number;
}

export interface OrderItemRecord {
  id: string;
  productId: string;
  productName: string;
  colorId: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPriceArs: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingZone: ShippingZone;
  paymentMethod: PaymentMethod;
  subtotalArs: number;
  discountArs: number;
  shippingArs: number;
  totalArs: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemRecord[];
}
