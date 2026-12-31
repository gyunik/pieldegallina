import { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { CATEGORIES, PALETTE, PRODUCTS } from './data/products';
import { CartItem, CategoryId, GenderFit, Product, SizeCode } from './types';
import { getUnitPriceForQuantity } from './utils/pricing';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';

const ALL_FITS: GenderFit[] = ['Unisex', 'Hombre', 'Mujer', 'Niños'];
const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const FILTER_COLORS = Object.values(PALETTE);

export function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('todas');
  const [selectedFit, setSelectedFit] = useState<GenderFit | null>(null);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<SizeCode | null>(null);
  const [onlyRetroWeight, setOnlyRetroWeight] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc'>('popular');

  const [modalState, setModalState] = useState<{
    product: Product;
    colorId: string;
  } | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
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
  }, [activeCategory, selectedFit, selectedColorId, selectedSize, onlyRetroWeight, searchQuery, sortBy]);

  const totalCartUnits = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      const product = PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + getUnitPriceForQuantity(product.basePriceArs, totalCartUnits) * item.quantity;
    }, 0);
  }, [cartItems, totalCartUnits]);

  const handleAddBulkToCart = (
    productId: string,
    colorId: string,
    quantities: Partial<Record<SizeCode, number>>
  ) => {
    setCartItems((prev) => {
      const next = [...prev];
      (Object.entries(quantities) as [SizeCode, number][]).forEach(([size, qty]) => {
        if (!qty || qty <= 0) return;
        const existingIdx = next.findIndex(
          (it) => it.productId === productId && it.colorId === colorId && it.size === size
        );
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + qty,
          };
        } else {
          next.push({ productId, colorId, size, quantity: qty });
        }
      });
      return next;
    });
  };

  const handleUpdateCartQty = (index: number, delta: number) => {
    setCartItems((prev) => {
      const next = [...prev];
      const updated = next[index].quantity + delta;
      if (updated <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...next[index], quantity: updated };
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

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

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
        onOpenWholesaleInfo={() => {
          document.getElementById('escala-mayorista')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <HeroSection
        onScrollToCatalog={scrollToCatalog}
        onSelectRetro={() => {
          setActiveCategory('retro');
          scrollToCatalog();
        }}
      />

      <main className="catalog-section" id="catalogo">
        <div className="container">
          <div className="catalog-header-row">
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 26, color: 'var(--secondary)' }}>
                Catálogo Oficial de Camisetas
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Precios finales en pesos argentinos (ARS) • Descuento por pack aplicado al elegir cantidad
              </p>
            </div>
            <div className="results-count">
              <strong>{filteredProducts.length}</strong>{' '}
              {filteredProducts.length === 1 ? 'modelo disponible' : 'modelos disponibles'}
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
                        {cat.label} ({cat.count})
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
                      onSelect={(p, colorId) => setModalState({ product: p, colorId })}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {modalState && (
        <ProductModal
          product={modalState.product}
          initialColorId={modalState.colorId}
          onClose={() => setModalState(null)}
          onAddBulkToCart={handleAddBulkToCart}
        />
      )}

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        products={PRODUCTS}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
      />
    </div>
  );
}

export default App;
