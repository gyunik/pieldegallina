import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { Product } from '../types';
import { formatArs, getLowestWholesalePrice } from '../utils/pricing';
import { getProductTotalStock, resolveProductImageUrl } from '../utils/stock';
import { GarmentIllustration } from './GarmentIllustration';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product, initialColorId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const [selectedColorId, setSelectedColorId] = useState(product.colors[0]?.id ?? '');
  const [imgError, setImgError] = useState(false);
  const activeColor =
    product.colors.find((c) => c.id === selectedColorId) ?? product.colors[0];

  const lowestPrice = getLowestWholesalePrice(product.basePriceArs);
  const visibleColors = product.colors.slice(0, 5);
  const extraColorsCount = product.colors.length - visibleColors.length;
  const totalStock = getProductTotalStock(product);
  const isOutOfStock = totalStock <= 0;

  return (
    <article className="product-card" style={{ opacity: isOutOfStock ? 0.85 : 1 }}>
      <div
        className="product-visual"
        onClick={() => onSelect(product, activeColor?.id ?? '')}
        title={`Ver ${product.name}`}
      >
        {isOutOfStock ? (
          <span className="product-badge" style={{ background: '#1A1A1A' }}>
            Sin stock
          </span>
        ) : totalStock <= 8 ? (
          <span className="product-badge">Últimas {totalStock} u.</span>
        ) : (
          product.badge && <span className="product-badge">{product.badge}</span>
        )}
        <span className="product-gsm-badge">{product.gsm} g/m²</span>
        {!imgError && product.image ? (
          <img
            key={product.image}
            src={resolveProductImageUrl(product.image)}
            alt={product.name}
            onError={() => setImgError(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        ) : (
          <GarmentIllustration
            silhouette={product.silhouette}
            colorHex={activeColor?.hex ?? '#FFFFFF'}
            isLight={activeColor?.isLight}
            pattern={product.pattern}
            size={170}
          />
        )}
      </div>

      <div className="product-body">
        <div className="product-meta-row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Star size={12} fill="#C5A059" color="#C5A059" />
            <strong style={{ color: 'var(--secondary)' }}>{product.rating}</strong> ({product.reviewsCount})
          </span>

          <div className="card-swatches" aria-label="Variantes disponibles">
            {visibleColors.map((color) => (
              <button
                key={color.id}
                type="button"
                className={`card-swatch ${activeColor?.id === color.id ? 'active' : ''}`}
                style={{ backgroundColor: color.hex }}
                title={color.name}
                onClick={() => setSelectedColorId(color.id)}
                aria-label={`Color ${color.name}`}
              />
            ))}
            {extraColorsCount > 0 && (
              <span className="more-colors">+{extraColorsCount}</span>
            )}
          </div>
        </div>

        <h3
          className="product-title"
          onClick={() => onSelect(product, activeColor?.id ?? '')}
        >
          {product.name}
        </h3>
        <div className="product-subtitle">
          {product.brandLine} • {product.fit} •{' '}
          <span style={{ color: isOutOfStock ? 'var(--primary)' : 'var(--text-muted)', fontWeight: 700 }}>
            {isOutOfStock ? 'Agotado' : `${totalStock} en stock`}
          </span>
        </div>

        <div className="product-pricing-block">
          <span className="price-unit">{formatArs(product.basePriceArs)}</span>
          <div className="wholesale-pill-banner">
            <span>Pack 50+ (-35%)</span>
            <span>Desde {formatArs(lowestPrice)}</span>
          </div>
          <button
            type="button"
            className="card-cta-btn"
            onClick={() => onSelect(product, activeColor?.id ?? '')}
          >
            {isOutOfStock ? 'Ver detalle (sin stock)' : 'Elegir talles y cantidad'}
          </button>
        </div>
      </div>
    </article>
  );
};
