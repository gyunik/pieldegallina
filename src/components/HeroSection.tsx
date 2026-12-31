import React from 'react';
import { ArrowRight, CheckCircle2, Truck, ShieldCheck, Percent, Users, Landmark } from 'lucide-react';
import { VOLUME_TIERS } from '../utils/pricing';

interface HeroSectionProps {
  onScrollToCatalog: () => void;
  onSelectRetro: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onScrollToCatalog,
  onSelectRetro,
}) => {
  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-grid">
          <div>
            <div className="hero-eyebrow">
              <span>★</span>
              <span>Tienda Exclusiva River Plate</span>
            </div>
            <h1 className="hero-title">
              La Banda en el pecho: <span>Titulares, Suplentes y Retro</span>
            </h1>
            <p className="hero-subtitle">
              Llevá una sola camiseta para el próximo partido o equipá a toda tu peña y equipo
              con descuentos automáticos por volumen. Confección técnica respirable y ediciones
              históricas fieles al detalle.
            </p>

            <div className="hero-ctas">
              <button type="button" className="btn-primary" onClick={onScrollToCatalog}>
                Explorar Catálogo
                <ArrowRight size={16} />
              </button>
              <button type="button" className="btn-secondary" onClick={onSelectRetro}>
                Ver Retro / Históricas
              </button>
            </div>

            <div className="hero-trust">
              <div className="trust-item">
                <CheckCircle2 size={16} className="trust-icon" />
                <span>Sin mínimo de compra</span>
              </div>
              <div className="trust-item">
                <Percent size={16} className="trust-icon" />
                <span>Hasta 35% OFF por pack</span>
              </div>
              <div className="trust-item">
                <Truck size={16} className="trust-icon" />
                <span>Envíos a todo el país</span>
              </div>
              <div className="trust-item">
                <ShieldCheck size={16} className="trust-icon" />
                <span>Calidad garantizada</span>
              </div>
            </div>
          </div>

          <div className="hero-wholesale-card" id="escala-mayorista">
            <div className="wholesale-card-body">
              <div className="wholesale-card-header">
                <div>
                  <h3>Packs para Peñas y Equipos</h3>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Combiná modelos y talles en un mismo pedido
                  </span>
                </div>
                <Users size={20} color="#C5A059" />
              </div>

              <div className="tier-list">
                {VOLUME_TIERS.map((tier) => {
                  const isMax = tier.discountPct >= 35;
                  const isGold = tier.discountPct === 28;
                  return (
                    <div
                      key={tier.label}
                      className={`tier-row ${isMax ? 'highlight' : ''}`}
                    >
                      <span>{tier.label}</span>
                      {tier.discountPct === 0 ? (
                        <span style={{ color: 'var(--text-muted)', fontSize: 11.5, textTransform: 'uppercase' }}>
                          Precio Unitario
                        </span>
                      ) : (
                        <span
                          className={`tier-badge ${
                            isMax ? 'crimson' : isGold ? 'gold' : ''
                          }`}
                        >
                          {tier.discountPct}% OFF
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="wholesale-card-footer">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Landmark size={14} color="#C5A059" />
                10% OFF adicional por transferencia
              </span>
              <span style={{ color: '#C5A059' }}>Acumulable</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
