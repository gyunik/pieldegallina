import { CartItem, Product, SizeCode } from '../types';

export const DEFAULT_FALLBACK_STOCK = 10;

export function variantKey(colorId: string, size: SizeCode | string): string {
  return `${colorId}::${size}`;
}

export function getVariantStock(
  product: Product,
  colorId: string,
  size: SizeCode | string
): number {
  return product.stockByVariant[variantKey(colorId, size)] ?? 0;
}

export function getProductTotalStock(product: Product): number {
  return Object.values(product.stockByVariant).reduce((sum, qty) => sum + qty, 0);
}

export function getCartQtyForVariant(
  cartItems: CartItem[],
  productId: string,
  colorId: string,
  size: SizeCode | string
): number {
  return (
    cartItems.find(
      (item) =>
        item.productId === productId &&
        item.colorId === colorId &&
        item.size === size
    )?.quantity ?? 0
  );
}

/**
 * Resuelve URLs tanto de Supabase Storage (http/https) como rutas estáticas locales.
 */
export function resolveProductImageUrl(image: string): string {
  if (/^https?:\/\//i.test(image)) {
    return image;
  }
  const cleanPath = image.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${cleanPath}`;
}

export function buildFallbackStockMap(
  product: Pick<Product, 'colors' | 'sizes'>,
  defaultQty = DEFAULT_FALLBACK_STOCK
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const color of product.colors) {
    for (const size of product.sizes) {
      map[variantKey(color.id, size)] = defaultQty;
    }
  }
  return map;
}
