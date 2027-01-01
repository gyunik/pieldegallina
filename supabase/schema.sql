-- ============================================================================
-- Piel de Gallina — Esquema de Inventario Real, Pedidos y Storage (Supabase)
-- Ejecutar completo en el SQL Editor de Supabase.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Tabla de productos
create table if not exists public.products (
  id text primary key,
  sku text not null unique,
  name text not null,
  brand_line text not null,
  category text not null check (category in ('titulares', 'suplentes', 'retro', 'entrenamiento', 'ninos')),
  fit text not null check (fit in ('Unisex', 'Hombre', 'Mujer', 'Niños')),
  silhouette text not null default 'tshirt' check (silhouette in ('tshirt', 'oversized', 'longsleeve', 'hoodie', 'tank', 'polo')),
  pattern text not null default 'sash' check (pattern in ('sash', 'sash-black', 'tricolor', 'solid')),
  image text not null,
  fabric text not null,
  gsm integer not null default 165 check (gsm > 0),
  composition text not null,
  print_ready jsonb not null default '[]'::jsonb,
  base_price_ars integer not null check (base_price_ars >= 0),
  colors jsonb not null default '[]'::jsonb,
  sizes jsonb not null default '[]'::jsonb,
  badge text,
  rating numeric(2, 1) not null default 5.0,
  reviews_count integer not null default 0,
  description text not null default '',
  is_best_seller boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Tabla de stock por variante (producto + color + talle)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  color_id text not null,
  size text not null,
  stock integer not null default 0 check (stock >= 0),
  updated_at timestamptz not null default now(),
  unique (product_id, color_id, size)
);

create index if not exists idx_product_variants_product_id
  on public.product_variants(product_id);

-- 3. Tablas de pedidos
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number integer generated always as identity (start with 1001) unique,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  shipping_zone text not null check (shipping_zone in ('retiro', 'amba', 'interior')),
  payment_method text not null check (payment_method in ('transferencia', 'mercadopago')),
  subtotal_ars integer not null check (subtotal_ars >= 0),
  discount_ars integer not null default 0 check (discount_ars >= 0),
  shipping_ars integer not null default 0 check (shipping_ars >= 0),
  total_ars integer not null check (total_ars >= 0),
  status text not null default 'pendiente' check (status in ('pendiente', 'pagado', 'enviado', 'cancelado')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  color_id text not null,
  color_name text not null,
  size text not null,
  quantity integer not null check (quantity > 0),
  unit_price_ars integer not null check (unit_price_ars >= 0)
);

-- 4. Row Level Security (RLS)
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Lectura pública de productos activos; admin autenticado ve todos
drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select
  to anon, authenticated
  using (is_active = true or auth.role() = 'authenticated');

drop policy if exists "Authenticated can manage products" on public.products;
create policy "Authenticated can manage products"
  on public.products for all
  to authenticated
  using (true)
  with check (true);

-- Lectura pública de stock; escritura solo admin autenticado (las ventas descuentan vía RPC)
drop policy if exists "Public can read variants" on public.product_variants;
create policy "Public can read variants"
  on public.product_variants for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can manage variants" on public.product_variants;
create policy "Authenticated can manage variants"
  on public.product_variants for all
  to authenticated
  using (true)
  with check (true);

-- Pedidos: solo admin autenticado puede leer/actualizar; la creación es exclusivamente vía RPC
drop policy if exists "Authenticated can read orders" on public.orders;
create policy "Authenticated can read orders"
  on public.orders for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can update orders" on public.orders;
create policy "Authenticated can update orders"
  on public.orders for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can read order items" on public.order_items;
create policy "Authenticated can read order items"
  on public.order_items for select
  to authenticated
  using (true);

-- Permisos de tabla explícitos para anon y authenticated (requerido además de RLS)
grant usage on schema public to anon, authenticated;
grant select on public.products, public.product_variants to anon;
grant select, insert, update, delete on public.products, public.product_variants to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 5. Función atómica para crear pedido y descontar stock
create or replace function public.create_order_and_deduct_stock(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_shipping_zone text,
  p_payment_method text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_units integer := 0;
  v_discount_pct integer := 0;
  v_subtotal integer := 0;
  v_transfer_discount integer := 0;
  v_shipping integer := 0;
  v_total integer := 0;
  v_order_id uuid;
  v_order_number integer;
  v_item jsonb;
  v_product record;
  v_variant record;
  v_qty integer;
  v_unit_price integer;
  v_color_name text;
  v_color_elem jsonb;
begin
  if trim(coalesce(p_customer_name, '')) = '' or trim(coalesce(p_customer_phone, '')) = '' then
    raise exception 'Nombre y teléfono/WhatsApp son obligatorios.';
  end if;

  if p_shipping_zone not in ('retiro', 'amba', 'interior') then
    raise exception 'Zona de envío inválida.';
  end if;

  if p_payment_method not in ('transferencia', 'mercadopago') then
    raise exception 'Medio de pago inválido.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío.';
  end if;

  -- Calcular total de unidades para escala mayorista
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty <= 0 then
      raise exception 'Cantidad inválida en el carrito.';
    end if;
    v_total_units := v_total_units + v_qty;
  end loop;

  if v_total_units >= 50 then
    v_discount_pct := 35;
  elsif v_total_units >= 25 then
    v_discount_pct := 28;
  elsif v_total_units >= 12 then
    v_discount_pct := 20;
  elsif v_total_units >= 6 then
    v_discount_pct := 10;
  else
    v_discount_pct := 0;
  end if;

  -- Verificar y descontar stock bloqueando filas
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::integer;

    select * into v_product
    from public.products
    where id = (v_item->>'productId') and is_active = true;

    if not found then
      raise exception 'El producto % no está disponible.', (v_item->>'productId');
    end if;

    select * into v_variant
    from public.product_variants
    where product_id = v_product.id
      and color_id = (v_item->>'colorId')
      and size = (v_item->>'size')
    for update;

    if not found or v_variant.stock < v_qty then
      raise exception 'Stock insuficiente para % (talle %, color %). Disponible: %.',
        v_product.name,
        (v_item->>'size'),
        (v_item->>'colorId'),
        coalesce(v_variant.stock, 0);
    end if;

    update public.product_variants
    set stock = stock - v_qty,
        updated_at = now()
    where id = v_variant.id;

    v_unit_price := round(v_product.base_price_ars * (1 - v_discount_pct / 100.0))::integer;
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
  end loop;

  if p_payment_method = 'transferencia' then
    v_transfer_discount := round(v_subtotal * 0.10)::integer;
  end if;

  if p_shipping_zone = 'retiro' then
    v_shipping := 0;
  elsif p_shipping_zone = 'amba' then
    v_shipping := case when v_subtotal >= 120000 then 0 else 5900 end;
  else
    v_shipping := case when v_subtotal >= 180000 then 0 else 9800 end;
  end if;

  v_total := v_subtotal - v_transfer_discount + v_shipping;

  insert into public.orders (
    customer_name,
    customer_phone,
    customer_email,
    shipping_zone,
    payment_method,
    subtotal_ars,
    discount_ars,
    shipping_ars,
    total_ars
  ) values (
    trim(p_customer_name),
    trim(p_customer_phone),
    nullif(trim(coalesce(p_customer_email, '')), ''),
    p_shipping_zone,
    p_payment_method,
    v_subtotal,
    v_transfer_discount,
    v_shipping,
    v_total
  )
  returning id, order_number into v_order_id, v_order_number;

  -- Insertar ítems del pedido
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id = (v_item->>'productId');
    v_unit_price := round(v_product.base_price_ars * (1 - v_discount_pct / 100.0))::integer;

    v_color_name := (v_item->>'colorId');
    for v_color_elem in select * from jsonb_array_elements(v_product.colors)
    loop
      if v_color_elem->>'id' = (v_item->>'colorId') then
        v_color_name := v_color_elem->>'name';
        exit;
      end if;
    end loop;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      color_id,
      color_name,
      size,
      quantity,
      unit_price_ars
    ) values (
      v_order_id,
      v_product.id,
      v_product.name,
      (v_item->>'colorId'),
      v_color_name,
      (v_item->>'size'),
      v_qty,
      v_unit_price
    );
  end loop;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_ars', v_total
  );
end;
$$;

grant execute on function public.create_order_and_deduct_stock(text, text, text, text, text, jsonb)
  to anon, authenticated;

-- 6. Función admin para cambiar estado de pedido y devolver stock si se cancela
create or replace function public.update_order_status(
  p_order_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_item record;
begin
  if auth.role() <> 'authenticated' then
    raise exception 'No autorizado.';
  end if;

  if p_new_status not in ('pendiente', 'pagado', 'enviado', 'cancelado') then
    raise exception 'Estado inválido.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido no encontrado.';
  end if;

  if v_order.status <> 'cancelado' and p_new_status = 'cancelado' then
    for v_item in select * from public.order_items where order_id = p_order_id
    loop
      update public.product_variants
      set stock = stock + v_item.quantity,
          updated_at = now()
      where product_id = v_item.product_id
        and color_id = v_item.color_id
        and size = v_item.size;
    end loop;
  elsif v_order.status = 'cancelado' and p_new_status <> 'cancelado' then
    for v_item in select * from public.order_items where order_id = p_order_id
    loop
      update public.product_variants
      set stock = stock - v_item.quantity,
          updated_at = now()
      where product_id = v_item.product_id
        and color_id = v_item.color_id
        and size = v_item.size
        and stock >= v_item.quantity;
      if not found then
        raise exception 'No hay stock suficiente para reactivar el pedido.';
      end if;
    end loop;
  end if;

  update public.orders set status = p_new_status where id = p_order_id;
end;
$$;

grant execute on function public.update_order_status(uuid, text) to authenticated;

-- 7. Bucket de Storage para fotos de productos
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can read product images" on storage.objects;
create policy "Public can read product images"
  on storage.objects for select
  to public
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated can upload product images" on storage.objects;
create policy "Authenticated can upload product images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images');

drop policy if exists "Authenticated can update product images" on storage.objects;
create policy "Authenticated can update product images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated can delete product images" on storage.objects;
create policy "Authenticated can delete product images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images');

-- 8. Seed inicial de los 9 productos actuales (idempotente)
insert into public.products (
  id, sku, name, brand_line, category, fit, silhouette, pattern, image,
  fabric, gsm, composition, print_ready, base_price_ars, colors, sizes,
  badge, rating, reviews_count, description, is_best_seller
) values
(
  'rp-titular-2526', 'PG-TIT-2526',
  'Camiseta Titular La Banda 2025/26 — Versión Hincha',
  'Colección Oficial', 'titulares', 'Hombre', 'tshirt', 'sash', 'products/stitch-titular.png',
  'Microfibra Dry-Fit', 165, '100% Poliéster Respirable',
  '["Escudo Bordado", "Dorsal Personalizado", "Parches"]'::jsonb,
  89900,
  '[{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true},{"id":"crema","name":"Crema Retro","hex":"#F3EFE0","isLight":true}]'::jsonb,
  '["XS","S","M","L","XL","XXL","3XL"]'::jsonb,
  'Nueva Temporada', 4.9, 412,
  'La clásica banda roja cruzando el pecho con cuello en V ribeteado en negro y rojo. Tejido respirable de secado rápido ideal para alentar en el Monumental.',
  true
),
(
  'rp-titular-mujer', 'PG-TIT-DM26',
  'Camiseta Titular La Banda 2025/26 — Corte Dama',
  'Colección Oficial', 'titulares', 'Mujer', 'tshirt', 'sash', 'products/titular-mujer.jpg',
  'Microfibra Dry-Fit', 160, '100% Poliéster Respirable',
  '["Escudo Bordado", "Dorsal Personalizado"]'::jsonb,
  84900,
  '[{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true}]'::jsonb,
  '["XS","S","M","L","XL","XXL"]'::jsonb,
  null, 4.9, 198,
  'Moldería entallada femenina con la icónica banda carmesí al frente y espalda, detalles en negro tinta y escudo tejido de alta definición.',
  false
),
(
  'rp-suplente-negra', 'PG-SUP-NG25',
  'Camiseta Suplente Negra Banda Roja 2025',
  'Alternativa', 'suplentes', 'Unisex', 'tshirt', 'sash-black', 'products/suplente-negra.jpg',
  'Interlock Aero', 170, '100% Poliéster Técnico',
  '["Escudo Termosellado", "Estampa Dorsal Blanca"]'::jsonb,
  87900,
  '[{"id":"negro","name":"Negro Tinta","hex":"#1A1A1A"},{"id":"gris-oscuro","name":"Gris Carbón","hex":"#374151"}]'::jsonb,
  '["S","M","L","XL","XXL","3XL"]'::jsonb,
  'Más Pedida', 4.9, 285,
  'Inspirada en las noches coperas: base negro tinta de alto contraste con banda diagonal carmesí y vivos dorados en cuello y puños.',
  true
),
(
  'rp-suplente-bordo', 'PG-SUP-TR25',
  'Camiseta Alternativa Tricolor & Bordó Homenaje',
  'Edición Especial', 'suplentes', 'Unisex', 'tshirt', 'tricolor', 'products/stitch-tricolor.png',
  'Piqué Deportivo', 180, '100% Poliéster Piqué',
  '["Escudo Bordado", "Números Retro"]'::jsonb,
  82900,
  '[{"id":"bordo","name":"Bordó Torino","hex":"#6E1423"},{"id":"rojo","name":"Rojo Carmesí","hex":"#C8102E"},{"id":"negro","name":"Negro Tinta","hex":"#1A1A1A"}]'::jsonb,
  '["S","M","L","XL","XXL"]'::jsonb,
  null, 4.8, 164,
  'Tributo histórico a la amistad con Torino y la tradicional tricolor de bastones rojos, blancos y negros.',
  false
),
(
  'rp-retro-1986', 'PG-RET-1986',
  'Camiseta Retro 1986 — Campeón de América y del Mundo',
  'Archivo Histórico', 'retro', 'Unisex', 'polo', 'sash', 'products/stitch-retro86.png',
  'Algodón Piqué Pesado', 220, '100% Algodón Peinado',
  '["Escudo Retro Bordado", "Número 10 / 9 Felpa"]'::jsonb,
  74900,
  '[{"id":"crema","name":"Crema Retro","hex":"#F3EFE0","isLight":true},{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true}]'::jsonb,
  '["S","M","L","XL","XXL"]'::jsonb,
  'Edición 1986', 5.0, 349,
  'Réplica fiel de la gloriosa temporada 1986: cuello polo clásico, tela de algodón con cuerpo y emblema histórico bordado.',
  true
),
(
  'rp-retro-1996', 'PG-RET-1996',
  'Camiseta Retro 1996 Manga Larga — Noche de Copa',
  'Archivo Histórico', 'retro', 'Hombre', 'longsleeve', 'sash', 'products/retro-1996.jpg',
  'Jacquard Retro', 210, '85% Poliéster / 15% Algodón',
  '["Escudo Bordado", "Dorsal Clásico"]'::jsonb,
  79900,
  '[{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true},{"id":"crema","name":"Crema Retro","hex":"#F3EFE0","isLight":true}]'::jsonb,
  '["S","M","L","XL","XXL"]'::jsonb,
  'Coleccionista', 4.9, 231,
  'Manga larga con puños tejidos y cuello solapa que inmortalizó la conquista continental del 96.',
  false
),
(
  'rp-retro-2018', 'PG-RET-2018',
  'Camiseta Histórica 2018 — La Gloria Eterna',
  'Archivo Histórico', 'retro', 'Unisex', 'tshirt', 'sash', 'products/retro-2018.jpg',
  'Interlock Premium', 175, '100% Poliéster Técnico',
  '["Parche Campeón Dorado", "Dorsal Oficial"]'::jsonb,
  85900,
  '[{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true}]'::jsonb,
  '["XS","S","M","L","XL","XXL"]'::jsonb,
  'Conmemorativa', 5.0, 518,
  'La camiseta que quedó grabada para siempre en Madrid. Incluye detalles dorados conmemorativos y cuello redondo clásico.',
  false
),
(
  'rp-entrenamiento-buzo', 'PG-ENT-BZ26',
  'Buzo de Entrenamiento Medio Cierre / Capucha 2026',
  'Training Pro', 'entrenamiento', 'Unisex', 'hoodie', 'solid', 'products/stitch-entrenamiento.png',
  'Frisa Técnica Liviana', 260, '80% Algodón / 20% Poliéster',
  '["Escudo Termosellado", "Vivos Carmesí"]'::jsonb,
  94500,
  '[{"id":"negro","name":"Negro Tinta","hex":"#1A1A1A"},{"id":"rojo","name":"Rojo Carmesí","hex":"#C8102E"},{"id":"gris-oscuro","name":"Gris Carbón","hex":"#374151"}]'::jsonb,
  '["S","M","L","XL","XXL"]'::jsonb,
  'Training', 4.8, 142,
  'Abrigo técnico de entrenamiento en negro tinta con detalles en rojo carmesí. Ideal para pretemporada, viaje o uso urbano.',
  false
),
(
  'rp-ninos-titular', 'PG-KID-2526',
  'Camiseta Titular Niños La Banda (Talles 4 al 16)',
  'Semillero', 'ninos', 'Niños', 'tshirt', 'sash', 'products/stitch-ninos.png',
  'Microfibra Soft', 160, '100% Poliéster Hipoalergénico',
  '["Escudo Bordado", "Nombre y Número"]'::jsonb,
  64900,
  '[{"id":"blanco","name":"Blanco Banda Roja","hex":"#FFFFFF","isLight":true},{"id":"negro","name":"Negro Tinta","hex":"#1A1A1A"}]'::jsonb,
  '["XS","S","M","L"]'::jsonb,
  'Semillero', 4.9, 204,
  'Para los más chicos de la familia millonaria. Tela suave, fresca y resistente. Equivalencia: XS (4-6), S (8-10), M (12), L (14-16).',
  false
)
on conflict (id) do nothing;

-- Stock inicial (10 unidades por cada combinación de producto + color + talle)
insert into public.product_variants (product_id, color_id, size, stock)
select
  p.id,
  c->>'id' as color_id,
  s.value as size,
  10 as stock
from public.products p
cross join jsonb_array_elements(p.colors) as c
cross join jsonb_array_elements_text(p.sizes) as s(value)
on conflict (product_id, color_id, size) do nothing;
