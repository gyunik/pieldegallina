import React, { useState } from 'react';
import { Search, ShoppingBag, X, Shield, Trophy, Lock } from 'lucide-react';
import { CATEGORIES } from '../data/products';
import { CategoryId } from '../types';
import { formatArs } from '../utils/pricing';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  cartCount: number;
  cartSubtotal: number;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  cartCount,
  cartSubtotal,
  onOpenCart,
  onOpenAdmin,
}) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <>
      <div className="announcement-bar">
        <div className="container">
          <div className="announcement-bar-inner">
            <div className="announcement-left">
              <span className="announcement-pill">TIENDA MILLONARIA • ARGENTINA</span>
              <span>
                Envíos a todo el país • 3 y 6 cuotas sin interés • Hasta 35% OFF para Peñas y Equipos
              </span>
            </div>
            <span className="announcement-right">RETIRO EN NÚÑEZ, CABA</span>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="container">
          <div className="header-main">
            <div
              className="brand-logo"
              onClick={() => {
                onCategoryChange('todas');
                onSearchChange('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Piel de Gallina — Inicio"
            >
              {!logoError ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={`${import.meta.env.BASE_URL}logo-piel-de-gallina.png`}
                    alt="Piel de Gallina"
                    style={{
                      width: 44,
                      height: 44,
                      objectFit: 'contain',
                      border: '1.5px solid #1A1A1A',
                      borderRadius: 4,
                      padding: 2,
                      background: '#FFFFFF',
                    }}
                    onError={() => setLogoError(true)}
                  />
                  <div style={{ lineHeight: 1.05 }}>
                    <strong
                      className="font-display"
                      style={{ fontSize: 18, color: '#1A1A1A', display: 'block' }}
                    >
                      PIEL DE GALLINA
                    </strong>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#C8102E',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Camisetas de River
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 4,
                      background: '#1A1A1A',
                      border: '2px solid #C5A059',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Shield size={20} color="#C8102E" fill="#C8102E" />
                  </div>
                  <div style={{ lineHeight: 1.05 }}>
                    <strong
                      className="font-display"
                      style={{ fontSize: 17, color: '#1A1A1A', display: 'block' }}
                    >
                      PIEL DE GALLINA
                    </strong>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#C8102E',
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Camisetas de River
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="search-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Buscar titular 2025/26, retro 1986, suplente, entrenamiento..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Buscar camisetas"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => onSearchChange('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                className="search-submit-btn"
                onClick={() => {
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                aria-label="Buscar"
              >
                <Search size={16} />
              </button>
            </div>

            <div className="header-actions">
              <button
                type="button"
                className="header-link-btn hide-mobile"
                onClick={() => onCategoryChange('retro')}
              >
                <Trophy size={14} color="#C5A059" />
                Archivo Retro
              </button>

              <button
                type="button"
                className="header-link-btn"
                onClick={onOpenAdmin}
                title="Panel de Inventario y Pedidos"
              >
                <Lock size={14} />
                <span className="hide-mobile">Admin</span>
              </button>

              <button type="button" className="cart-btn" onClick={onOpenCart}>
                <ShoppingBag size={16} />
                <span>{cartCount > 0 ? formatArs(cartSubtotal) : 'Carrito'}</span>
                <span className="cart-badge">{cartCount}</span>
              </button>
            </div>
          </div>
        </div>

        <nav className="category-nav" aria-label="Categorías">
          <div className="container">
            <div className="category-nav-inner">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`cat-tab ${activeCategory === cat.id ? 'active' : ''}`}
                  onClick={() => onCategoryChange(cat.id as CategoryId)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </nav>
      </header>
    </>
  );
};
