import React, { useState, useMemo } from 'react';
import { X, Plus, Minus, Check, ShoppingBag } from 'lucide-react';
import { Product, SizeCode } from '../types';
import {
  VOLUME_TIERS,
  formatArs,
  getTierForQuantity,
  getUnitPriceForQuantity,
} from '../utils/pricing';
import { GarmentIllustration } from './GarmentIllustration';

interface ProductModalProps {
  product: Product;
  initialColorId: string;
  onClose: () => void;
  onAddBulkToCart: (
    productId: string,
    colorId: string,
    quantities: Partial<Record<SizeCode, number>>
  ) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  initialColorId,
  onClose,
  onAddBulkToCart,
}) => {
  const [selectedColorId, setSelectedColorId] = useState(initialColorId);
  const [imgError, setImgError] = useState(false);
  const [sizeQuantities, setSizeQuantities] = useState<
    Partial<Record<SizeCode, number>>
  >({ [product.sizes[1] ?? product.sizes[0]]: 1 });
  const [addedFeedback, setAddedFeedback] = useState(false);

  const activeColor =
    product.colors.find((c) => c.id === selectedColorId) ?? product.colors[0];

  const totalUnits = useMemo(() => {
    return Object.values(sizeQuantities).reduce((sum, q) => sum + (q ?? 0), 0);
  }, [sizeQuantities]);

  const currentTier = getTierForQuantity(totalUnits || 1);
  const unitPrice = getUnitPriceForQuantity(
    product.basePriceArs,
    totalUnits || 1
  );
  const totalAmount = unitPrice * totalUnits;
  const fullPriceTotal = product.basePriceArs * totalUnits;
  const totalSavings = fullPriceTotal - totalAmount;

  const updateSizeQty = (size: SizeCode, delta: number) => {
    setSizeQuantities((prev) => {
      const current = prev[size] ?? 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [size]: next };
    });
  };

  const setExactQty = (size: SizeCode, value: string) => {
    const parsed = parseInt(value, 10);
    setSizeQuantities((prev) => ({
      ...prev,
      [size]: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
    }));
  };

  const handleQuickCurve = (qtyEach: number) => {
    const next: Partial<Record<SizeCode, number>> = {};
    product.sizes.forEach((s) => {
      next[s] = qtyEach;
    });
    setSizeQuantities(next);
  };

  const handleAdd = () => {
    if (totalUnits <= 0) return;
    onAddBulkToCart(product.id, activeColor.id, sizeQuantities);
    setAddedFeedback(true);
    setTimeout(() => {
      setAddedFeedback(false);
      onClose();
    }, 650);
  };

  return (
    <div className="backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="product-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Cerrar detalle"
        >
          <X size={18} />
        </button>

        <div className="modal-left">
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            {!imgError ? (
              <img
                src={`${import.meta.env.BASE_URL}${product.image}`}
                alt={product.name}
                onError={() => setImgError(true)}
                style={{
                  width: '100%',
                  maxWidth: 260,
                  height: 240,
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto',
                }}
              />
            ) : (
              <GarmentIllustration
                silhouette={product.silhouette}
                colorHex={activeColor.hex}
                isLight={activeColor.isLight}
                pattern={product.pattern}
                size={220}
              />
            )}
            <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: 'var(--secondary)' }}>
              Variante seleccionada: {activeColor.name}
            </div>
          </div>

          <div className="specs-grid">
            <div className="spec-box">
              <span>Tela</span>
              <strong>{product.fabric}</strong>
            </div>
            <div className="spec-box">
              <span>Gramaje</span>
              <strong>{product.gsm} g/m²</strong>
            </div>
            <div className="spec-box">
              <span>Composición</span>
              <strong>{product.composition}</strong>
            </div>
            <div className="spec-box">
              <span>SKU</span>
              <strong>{product.sku}</strong>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-soft)' }}>
              DETALLES Y TERMINACIONES:
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {product.printReady.map((tech) => (
                <span
                  key={tech}
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: '#fff',
                    border: '1px solid var(--gold)',
                    padding: '3px 8px',
                    borderRadius: 4,
                    color: 'var(--secondary)',
                  }}
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-right">
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>
            {product.brandLine} • {product.fit}
          </div>
          <h2 style={{ margin: '4px 0 8px', fontSize: 21, fontWeight: 700, color: 'var(--secondary)' }}>
            {product.name}
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {product.description}
          </p>

          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
              1. Elegí la variante ({product.colors.length} disponibles)
            </div>
            <div className="swatch-grid">
              {product.colors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`swatch-btn ${activeColor.id === c.id ? 'active' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                  onClick={() => setSelectedColorId(c.id)}
                  aria-label={`Color ${c.name}`}
                />
              ))}
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700 }}>
              2. Escala de precios por pack / peña
            </div>
            <div className="tier-table">
              {VOLUME_TIERS.map((tier) => {
                const tierPrice = Math.round(
                  product.basePriceArs * (1 - tier.discountPct / 100)
                );
                const isActive = currentTier.minQty === tier.minQty && totalUnits > 0;
                return (
                  <div
                    key={tier.label}
                    className={`tier-cell ${isActive ? 'active' : ''}`}
                  >
                    <div style={{ color: 'var(--text-soft)', fontWeight: 700 }}>
                      {tier.label}
                    </div>
                    <strong>{formatArs(tierPrice)}</strong>
                    <div style={{ color: 'var(--primary)', fontWeight: 700 }}>
                      {tier.discountPct > 0 ? `-${tier.discountPct}%` : 'Lista'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                3. Armá tu pedido por talle
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="filter-pill"
                  onClick={() => handleQuickCurve(2)}
                >
                  Curva x2
                </button>
                <button
                  type="button"
                  className="filter-pill"
                  onClick={() => handleQuickCurve(5)}
                >
                  Curva x5
                </button>
                <button
                  type="button"
                  className="filter-pill"
                  onClick={() => handleQuickCurve(0)}
                >
                  Limpiar
                </button>
              </div>
            </div>

            <div className="matrix-grid">
              {product.sizes.map((size) => {
                const qty = sizeQuantities[size] ?? 0;
                return (
                  <div
                    key={size}
                    className={`matrix-cell ${qty > 0 ? 'has-qty' : ''}`}
                  >
                    <span className="matrix-size-label">{size}</span>
                    <div className="matrix-qty-controls">
                      <button
                        type="button"
                        className="qty-step-btn"
                        onClick={() => updateSizeQty(size, -1)}
                        aria-label={`Restar talle ${size}`}
                      >
                        <Minus size={12} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        className="qty-input"
                        value={qty}
                        onChange={(e) => setExactQty(size, e.target.value)}
                        aria-label={`Cantidad talle ${size}`}
                      />
                      <button
                        type="button"
                        className="qty-step-btn"
                        onClick={() => updateSizeQty(size, 1)}
                        aria-label={`Sumar talle ${size}`}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              background: 'var(--surface)',
              borderRadius: 6,
              padding: 14,
              border: '1.5px solid var(--secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-soft)', fontWeight: 700 }}>
                {totalUnits} {totalUnits === 1 ? 'camiseta' : 'camisetas'} •{' '}
                {currentTier.discountPct > 0
                  ? `${currentTier.discountPct}% OFF aplicado`
                  : 'Precio individual'}
              </div>
              <div
                className="font-display"
                style={{ fontSize: 22, fontWeight: 700, color: 'var(--secondary)' }}
              >
                {formatArs(totalAmount)}
              </div>
              {totalSavings > 0 && (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>
                  Ahorrás {formatArs(totalSavings)} respecto al precio individual
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={totalUnits === 0}
              onClick={handleAdd}
              style={{
                opacity: totalUnits === 0 ? 0.5 : 1,
                minWidth: 200,
                background: addedFeedback ? '#1A1A1A' : undefined,
                borderColor: addedFeedback ? '#1A1A1A' : undefined,
              }}
            >
              {addedFeedback ? (
                <>
                  <Check size={18} />
                  ¡Agregado al carrito!
                </>
              ) : (
                <>
                  <ShoppingBag size={18} />
                  Agregar al carrito
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
