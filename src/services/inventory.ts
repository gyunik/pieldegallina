import { PRODUCTS } from '../data/products';
import { supabase } from '../lib/supabase';
import {
  CartItem,
  CheckoutCustomer,
  ColorOption,
  CreateOrderResult,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Product,
  ShippingZone,
  SizeCode,
} from '../types';
import { variantKey } from '../utils/stock';

interface DbProductRow {
  id: string;
  sku: string;
  name: string;
  brand_line: string;
  category: Product['category'];
  fit: Product['fit'];
  silhouette: Product['silhouette'];
  pattern: Product['pattern'];
  image: string;
  fabric: string;
  gsm: number;
  composition: string;
  print_ready: string[];
  base_price_ars: number;
  colors: ColorOption[];
  sizes: SizeCode[];
  badge: string | null;
  rating: number;
  reviews_count: number;
  description: string;
  is_best_seller: boolean;
  is_active: boolean;
}

interface DbVariantRow {
  product_id: string;
  color_id: string;
  size: string;
  stock: number;
}

function mapDbProduct(row: DbProductRow, stockMap: Record<string, number>): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    brandLine: row.brand_line,
    category: row.category,
    fit: row.fit,
    silhouette: row.silhouette,
    pattern: row.pattern,
    image: row.image,
    fabric: row.fabric,
    gsm: row.gsm,
    composition: row.composition,
    printReady: Array.isArray(row.print_ready) ? row.print_ready : [],
    basePriceArs: row.base_price_ars,
    colors: Array.isArray(row.colors) ? row.colors : [],
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    badge: row.badge ?? undefined,
    rating: Number(row.rating) || 5,
    reviewsCount: row.reviews_count ?? 0,
    description: row.description ?? '',
    isBestSeller: row.is_best_seller,
    isActive: row.is_active,
    stockByVariant: stockMap,
  };
}

export async function fetchCatalogProducts(includeInactive = false): Promise<{
  products: Product[];
  source: 'supabase' | 'fallback';
  error?: string;
}> {
  if (!supabase) {
    return { products: PRODUCTS, source: 'fallback' };
  }

  let productsQuery = supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: true });

  if (!includeInactive) {
    productsQuery = productsQuery.eq('is_active', true);
  }

  const [{ data: productRows, error: prodErr }, { data: variantRows, error: varErr }] =
    await Promise.all([
      productsQuery,
      supabase.from('product_variants').select('product_id, color_id, size, stock'),
    ]);

  if (prodErr || varErr) {
    return {
      products: PRODUCTS,
      source: 'fallback',
      error: prodErr?.message || varErr?.message,
    };
  }

  const stockByProduct = new Map<string, Record<string, number>>();
  for (const v of (variantRows ?? []) as DbVariantRow[]) {
    const map = stockByProduct.get(v.product_id) ?? {};
    map[variantKey(v.color_id, v.size)] = v.stock;
    stockByProduct.set(v.product_id, map);
  }

  const mapped = ((productRows ?? []) as DbProductRow[]).map((row) =>
    mapDbProduct(row, stockByProduct.get(row.id) ?? {})
  );

  return { products: mapped, source: 'supabase' };
}

export async function createOrderAndDeductStock(params: {
  customer: CheckoutCustomer;
  shippingZone: ShippingZone;
  paymentMethod: PaymentMethod;
  items: CartItem[];
}): Promise<CreateOrderResult> {
  if (!supabase) {
    throw new Error(
      'Supabase no está configurado. Revisá tus variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
    );
  }

  const { data, error } = await supabase.rpc('create_order_and_deduct_stock', {
    p_customer_name: params.customer.name,
    p_customer_phone: params.customer.phone,
    p_customer_email: params.customer.email,
    p_shipping_zone: params.shippingZone,
    p_payment_method: params.paymentMethod,
    p_items: params.items,
  });

  if (error) {
    throw new Error(error.message || 'No se pudo procesar el pedido.');
  }

  return data as CreateOrderResult;
}

export async function uploadProductImage(file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filePath = `${Date.now()}-${safeName || 'camiseta.png'}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, { upsert: true });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function upsertProductWithVariants(product: Product): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error: prodErr } = await supabase.from('products').upsert({
    id: product.id,
    sku: product.sku,
    name: product.name,
    brand_line: product.brandLine,
    category: product.category,
    fit: product.fit,
    silhouette: product.silhouette,
    pattern: product.pattern,
    image: product.image,
    fabric: product.fabric,
    gsm: product.gsm,
    composition: product.composition,
    print_ready: product.printReady,
    base_price_ars: product.basePriceArs,
    colors: product.colors,
    sizes: product.sizes,
    badge: product.badge?.trim() ? product.badge.trim() : null,
    rating: product.rating,
    reviews_count: product.reviewsCount,
    description: product.description,
    is_best_seller: Boolean(product.isBestSeller),
    is_active: product.isActive ?? true,
  });

  if (prodErr) {
    throw new Error(prodErr.message);
  }

  const variantRows = [];
  for (const color of product.colors) {
    for (const size of product.sizes) {
      variantRows.push({
        product_id: product.id,
        color_id: color.id,
        size,
        stock: Math.max(0, product.stockByVariant[variantKey(color.id, size)] ?? 0),
        updated_at: new Date().toISOString(),
      });
    }
  }

  if (variantRows.length > 0) {
    const { error: varErr } = await supabase
      .from('product_variants')
      .upsert(variantRows, { onConflict: 'product_id,color_id,size' });

    if (varErr) {
      throw new Error(varErr.message);
    }
  }
}

export async function updateVariantStock(
  productId: string,
  colorId: string,
  size: SizeCode,
  stock: number
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error } = await supabase.from('product_variants').upsert(
    {
      product_id: productId,
      color_id: colorId,
      size,
      stock: Math.max(0, Math.floor(stock)),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'product_id,color_id,size' }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function toggleProductActive(
  productId: string,
  isActive: boolean
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error } = await supabase
    .from('products')
    .update({ is_active: isActive })
    .eq('id', productId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) {
    throw new Error(error.message);
  }
}

interface DbOrderRow {
  id: string;
  order_number: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  shipping_zone: ShippingZone;
  payment_method: PaymentMethod;
  subtotal_ars: number;
  discount_ars: number;
  shipping_ars: number;
  total_ars: number;
  status: OrderStatus;
  created_at: string;
  order_items: Array<{
    id: string;
    product_id: string;
    product_name: string;
    color_id: string;
    color_name: string;
    size: string;
    quantity: number;
    unit_price_ars: number;
  }>;
}

export async function fetchOrders(): Promise<OrderRecord[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as DbOrderRow[]).map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email,
    shippingZone: row.shipping_zone,
    paymentMethod: row.payment_method,
    subtotalArs: row.subtotal_ars,
    discountArs: row.discount_ars,
    shippingArs: row.shipping_ars,
    totalArs: row.total_ars,
    status: row.status,
    createdAt: row.created_at,
    items: (row.order_items ?? []).map((it) => ({
      id: it.id,
      productId: it.product_id,
      productName: it.product_name,
      colorId: it.color_id,
      colorName: it.color_name,
      size: it.size,
      quantity: it.quantity,
      unitPriceArs: it.unit_price_ars,
    })),
  }));
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }

  const { error } = await supabase.rpc('update_order_status', {
    p_order_id: orderId,
    p_new_status: status,
  });

  if (error) {
    throw new Error(error.message);
  }
}
