import { useCallback, useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES, PALETTE, PRODUCTS } from './data/products';
import { isSupabaseConfigured } from './lib/supabase';
import { fetchCatalogProducts } from './services/inventory';
import { CartItem, CategoryId, GenderFit, Product, SizeCode } from './types';
import { getUnitPriceForQuantity } from './utils/pricing';
import { getVariantStock } from './utils/stock';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';

const ALL_FITS: GenderFit[] = ['Unisex', 'Hombre', 'Mujer', 'Niños'];
const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const FILTER_COLORS = Object.values(PALETTE);

export function App() {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [loadingCatalog, setLoadingCatalog] = useState(isSupabaseConfigured);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('todas');
  const [selectedFit, setSelectedFit] = useState<GenderFit | null>(null);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<SizeCode | null>(null);
  const [onlyRetroWeight, setOnlyRetroWeight] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc'>('popular');

  const [modalState, setModalState] = useState<{
    productId: string;
    colorId: string;
  } | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [adminOpen, setAdminOpen] = useState(() => window.location.hash === '#admin');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileFiltersOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileFiltersOpen]);

  const refreshCatalog = useCallback(async () => {
    const res = await fetchCatalogProducts(false);
    setProducts(res.products);
    setLoadingCatalog(false);
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { todas: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeCategory !== 'todas' && p.category !== activeCategory) return false;
      if (selectedFit && p.fit !== selectedFit) return false;
      if (selectedColorId && !p.colors.some((c) => c.id === selectedColorId)) return false;
      if (selectedSize && !p.sizes.includes(selectedSize)) return false;
      if (onlyRetroWeight && p.gsm < 200) return false;
      if (q) {
        const hay = `${p.name} ${p.fabric} ${p.brandLine} ${p.sku} ${p.printReady.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basePriceArs - b.basePriceArs);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.basePriceArs - a.basePriceArs);
    }
    return [...list].sort(
      (a, b) => (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0) || b.reviewsCount - a.reviewsCount
    );
  }, [
    products,
    activeCategory,
    selectedFit,
    selectedColorId,
    selectedSize,
    onlyRetroWeight,
    searchQuery,
    sortBy,
  ]);

  const totalCartUnits = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + getUnitPriceForQuantity(product.basePriceArs, totalCartUnits) * item.quantity;
    }, 0);
  }, [products, cartItems, totalCartUnits]);

  const handleAddBulkToCart = (
    productId: string,
    colorId: string,
    quantities: Partial<Record<SizeCode, number>>
  ) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    setCartItems((prev) => {
      const next = [...prev];
      (Object.entries(quantities) as [SizeCode, number][]).forEach(([size, qty]) => {
        if (!qty || qty <= 0) return;
        const maxStock = getVariantStock(product, colorId, size);
        const existingIdx = next.findIndex(
          (it) => it.productId === productId && it.colorId === colorId && it.size === size
        );
        if (existingIdx >= 0) {
          const clamped = Math.min(maxStock, next[existingIdx].quantity + qty);
          next[existingIdx] = { ...next[existingIdx], quantity: clamped };
        } else if (maxStock > 0) {
          next.push({ productId, colorId, size, quantity: Math.min(maxStock, qty) });
        }
      });
      return next;
    });
  };

  const handleUpdateCartQty = (index: number, delta: number) => {
    setCartItems((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      const product = products.find((p) => p.id === item.productId);
      const maxStock = product ? getVariantStock(product, item.colorId, item.size) : item.quantity;
      const updated = Math.min(maxStock, item.quantity + delta);
      if (updated <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...item, quantity: updated };
      }
      return next;
    });
  };

  const handleRemoveCartItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  const resetFilters = () => {
    setActiveCategory('todas');
    setSelectedFit(null);
    setSelectedColorId(null);
    setSelectedSize(null);
    setOnlyRetroWeight(false);
    setSearchQuery('');
  };

  const hasActiveFilters =
    activeCategory !== 'todas' ||
    selectedFit !== null ||
    selectedColorId !== null ||
    selectedSize !== null ||
    onlyRetroWeight ||
    searchQuery.trim() !== '';

  const activeFilterCount = [
    activeCategory !== 'todas',
    selectedFit !== null,
    selectedColorId !== null,
    selectedSize !== null,
    onlyRetroWeight,
  ].filter(Boolean).length;

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (activeCategory !== 'todas') {
      const catLabel = CATEGORIES.find((c) => c.id === activeCategory)?.label ?? activeCategory;
      chips.push({
        key: 'category',
        label: catLabel,
        onRemove: () => setActiveCategory('todas'),
      });
    }
    if (selectedFit) {
      chips.push({
        key: 'fit',
        label: selectedFit,
        onRemove: () => setSelectedFit(null),
      });
    }
    if (selectedColorId) {
      const colorName = FILTER_COLORS.find((c) => c.id === selectedColorId)?.name ?? selectedColorId;
      chips.push({
        key: 'color',
        label: colorName,
        onRemove: () => setSelectedColorId(null),
      });
    }
    if (selectedSize) {
      chips.push({
        key: 'size',
        label: `Talle ${selectedSize}`,
        onRemove: () => setSelectedSize(null),
      });
    }
    if (onlyRetroWeight) {
      chips.push({
        key: 'weight',
        label: '+200 g/m²',
        onRemove: () => setOnlyRetroWeight(false),
      });
    }
    if (searchQuery.trim() !== '') {
      chips.push({
        key: 'search',
        label: `“${searchQuery.trim()}”`,
        onRemove: () => setSearchQuery(''),
      });
    }
    return chips;
  }, [activeCategory, selectedFit, selectedColorId, selectedSize, onlyRetroWeight, searchQuery]);

  const renderFilterControls = () => (
    <>
      <div className="filter-group">
        <div className="filter-group-title">Categoría</div>
        <div className="filter-checkbox-list">
          {CATEGORIES.filter((c) => c.id !== 'todas').map((cat) => (
            <label key={cat.id} className="filter-checkbox-item">
              <input
                type="checkbox"
                checked={activeCategory === 'todas' || activeCategory === cat.id}
                onChange={() =>
                  setActiveCategory(
                    activeCategory === cat.id ? 'todas' : (cat.id as CategoryId)
                  )
                }
              />
              <span>
                {cat.label} ({categoryCounts[cat.id] ?? 0})
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <div className="filter-group-title">Corte / Género</div>
        <div className="filter-checkbox-list">
          {ALL_FITS.map((fit) => (
            <label key={fit} className="filter-checkbox-item">
              <input
                type="checkbox"
                checked={selectedFit === fit}
                onChange={() => setSelectedFit(selectedFit === fit ? null : fit)}
              />
              <span>{fit}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <div className="filter-group-title">Color Base</div>
        <div className="swatch-grid">
          {FILTER_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              className={`swatch-btn ${selectedColorId === color.id ? 'active' : ''}`}
              style={{ backgroundColor: color.hex }}
              title={color.name}
              onClick={() =>
                setSelectedColorId(selectedColorId === color.id ? null : color.id)
              }
              aria-label={`Filtrar por color ${color.name}`}
            />
          ))}
        </div>
      </div>

      <div className="filter-group">
        <div className="filter-group-title">Talle disponible</div>
        <div className="filter-pills">
          {ALL_SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              className={`filter-pill ${selectedSize === sz ? 'active' : ''}`}
              onClick={() => setSelectedSize(selectedSize === sz ? null : sz)}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group" style={{ marginBottom: 0 }}>
        <div className="filter-group-title">Tejido</div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={onlyRetroWeight}
            onChange={(e) => setOnlyRetroWeight(e.target.checked)}
          />
          Piqué / Algodón pesado (+200 g/m²)
        </label>
      </div>
    </>
  );

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const modalProduct = modalState
    ? products.find((p) => p.id === modalState.productId) ?? null
    : null;

  return (
    <div>
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeCategory={activeCategory}
        onCategoryChange={(cat) => {
          setActiveCategory(cat);
          scrollToCatalog();
        }}
        cartCount={totalCartUnits}
        cartSubtotal={cartSubtotal}
        onOpenCart={() => setCartOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <HeroSection
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          scrollToCatalog();
        }}
        onScrollToCatalog={scrollToCatalog}
      />

      <main className="catalog-section" id="catalogo">
        <div className="container">
          <div className="catalog-header-row">
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 26, color: 'var(--secondary)' }}>
                Catálogo Oficial de Camisetas
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Precios finales en pesos argentinos (ARS) • Stock real por talle • Descuento por pack
              </p>
            </div>
            <div className="results-count">
              {loadingCatalog ? (
                'Cargando stock...'
              ) : (
                <>
                  <strong>{filteredProducts.length}</strong>{' '}
                  {filteredProducts.length === 1 ? 'modelo disponible' : 'modelos disponibles'}
                </>
              )}
            </div>
          </div>

          <div className="catalog-layout">
            <aside className="filters-sidebar" aria-label="Filtros de catálogo">
              <div className="filter-header">
                <h2 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <SlidersHorizontal size={15} />
                  Filtros
                </h2>
                {hasActiveFilters && (
                  <button type="button" className="reset-filters-btn" onClick={resetFilters}>
                    Limpiar todo
                  </button>
                )}
              </div>

              {renderFilterControls()}
            </aside>

            <div>
              <div className="catalog-toolbar">
                <div className="results-count">
                  Mostrando <strong>{filteredProducts.length}</strong>{' '}
                  {filteredProducts.length === 1 ? 'camiseta' : 'camisetas'}
                  {searchQuery && (
                    <span>
                      {' '}
                      para “<strong>{searchQuery}</strong>”
                    </span>
                  )}
                </div>

                <div className="toolbar-actions">
                  <button
                    type="button"
                    className={`mobile-filter-btn ${activeFilterCount > 0 ? 'has-filters' : ''}`}
                    onClick={() => setMobileFiltersOpen(true)}
                    aria-expanded={mobileFiltersOpen}
                    aria-controls="mobile-filters-sheet"
                  >
                    <SlidersHorizontal size={15} />
                    <span>Filtrar</span>
                    {activeFilterCount > 0 && (
                      <span className="filter-badge">{activeFilterCount}</span>
                    )}
                  </button>

                  <select
                    className="sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Ordenar productos"
                  >
                    <option value="popular">Ordenar: Más elegidas</option>
                    <option value="price-asc">Menor precio</option>
                    <option value="price-desc">Mayor precio</option>
                  </select>
                </div>
              </div>

              {activeFilterChips.length > 0 && (
                <div className="active-filter-chips" aria-label="Filtros activos">
                  {activeFilterChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      className="filter-chip"
                      onClick={chip.onRemove}
                      aria-label={`Quitar filtro ${chip.label}`}
                    >
                      <span>{chip.label}</span>
                      <X size={12} />
                    </button>
                  ))}
                  {activeFilterChips.length > 1 && (
                    <button
                      type="button"
                      className="filter-chip-clear"
                      onClick={resetFilters}
                    >
                      Limpiar todo
                    </button>
                  )}
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div
                  style={{
                    background: 'var(--surface)',
                    border: '1.5px solid var(--secondary)',
                    borderRadius: 6,
                    padding: '48px 20px',
                    textAlign: 'center',
                  }}
                >
                  <h3 style={{ margin: '0 0 8px' }}>No encontramos camisetas con esos filtros</h3>
                  <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14 }}>
                    Probá quitando alguno de los filtros activos o buscando otra temporada.
                  </p>
                  <button type="button" className="btn-primary" onClick={resetFilters}>
                    Ver todo el catálogo
                  </button>
                </div>
              ) : (
                <div className="products-grid">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(p, colorId) => setModalState({ productId: p.id, colorId })}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {modalProduct && modalState && (
        <ProductModal
          product={modalProduct}
          initialColorId={modalState.colorId}
          cartItems={cartItems}
          onClose={() => setModalState(null)}
          onAddBulkToCart={handleAddBulkToCart}
        />
      )}

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        products={products}
        isSupabaseReady={isSupabaseConfigured}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onOrderSuccess={refreshCatalog}
      />

      <AdminPanel
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        onCatalogChanged={refreshCatalog}
      />

      {mobileFiltersOpen && (
        <div
          className="filter-sheet-backdrop"
          onClick={() => setMobileFiltersOpen(false)}
          role="presentation"
        >
          <div
            id="mobile-filters-sheet"
            className="filter-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Filtros de catálogo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="filter-sheet-handle" aria-hidden="true" />
            <div className="filter-sheet-header">
              <div className="filter-sheet-title-wrap">
                <h2>
                  <SlidersHorizontal size={15} />
                  Filtros
                </h2>
                {activeFilterCount > 0 && (
                  <span className="filter-badge">{activeFilterCount}</span>
                )}
              </div>
              <div className="filter-sheet-header-actions">
                {hasActiveFilters && (
                  <button type="button" className="reset-filters-btn" onClick={resetFilters}>
                    Limpiar todo
                  </button>
                )}
                <button
                  type="button"
                  className="filter-sheet-close"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Cerrar filtros"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="filter-sheet-body">{renderFilterControls()}</div>

            <div className="filter-sheet-footer">
              <button
                type="button"
                className="btn-primary filter-sheet-apply"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Ver {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'camiseta' : 'camisetas'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
