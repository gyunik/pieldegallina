import React from 'react';
import { Store, Award, CreditCard } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <>
      <section id="estampadores" className="trust-strip-section">
        <div className="container">
          <div className="trust-strip-grid">
            <div className="trust-strip-card">
              <Store size={22} color="#C8102E" />
              <h3>Retiro en Núñez, CABA</h3>
              <p>
                A 4 cuadras del Estadio Monumental. Retirá tu pedido en el día sin costo adicional.
              </p>
            </div>

            <div className="trust-strip-card">
              <Award size={22} color="#C5A059" />
              <h3>Archivo Histórico Fiel</h3>
              <p>
                Ediciones 1986, 1996 y 2018 con gramaje, cuellos y escudos bordados de época.
              </p>
            </div>

            <div className="trust-strip-card">
              <CreditCard size={22} color="#1A1A1A" />
              <h3>Pagos y Envíos Argentinos</h3>
              <p>
                3 y 6 cuotas sin interés con Mercado Pago, 10% OFF transferencia y envíos por Andreani.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h4 style={{ fontSize: 16, color: '#FFFFFF', marginBottom: 4 }}>PIEL DE GALLINA</h4>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#C5A059',
                  letterSpacing: '0.06em',
                  marginBottom: 12,
                  textTransform: 'uppercase',
                }}
              >
                Tienda Exclusiva River Plate
              </div>
              <p style={{ margin: 0, lineHeight: 1.55, color: '#d1d5db' }}>
                Camisetas Titulares, Suplentes, Retro y Entrenamiento para hinchas, peñas y
                equipos de todo el país.
              </p>
            </div>

            <div>
              <h4>Catálogo</h4>
              <ul className="footer-links">
                <li>Titulares 2025/26</li>
                <li>Suplentes & Alternativas</li>
                <li>Retro / Históricas</li>
                <li>Entrenamiento & Niños</li>
              </ul>
            </div>

            <div>
              <h4>Peñas & Retiro</h4>
              <ul className="footer-links">
                <li>Showroom Núñez: Av. del Libertador 7400, CABA</li>
                <li>Lun a Sáb de 10 a 19 hs • Días de partido abierto</li>
                <li style={{ color: '#C5A059', fontWeight: 700 }}>
                  Atención Peñas: +54 11 4555-1986
                </li>
              </ul>
            </div>

            <div>
              <h4>Medios de Pago y Envío</h4>
              <div className="footer-badges">
                <span className="footer-pill">Mercado Pago</span>
                <span className="footer-pill">6 Cuotas Sin Interés</span>
                <span className="footer-pill">Transferencia -10%</span>
                <span className="footer-pill">Andreani</span>
                <span className="footer-pill">Correo Argentino</span>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Piel de Gallina • República Argentina</span>
            <span style={{ color: '#C5A059', fontWeight: 700, letterSpacing: '0.05em' }}>
              EL MÁS GRANDE LEJOS
            </span>
          </div>
        </div>
      </footer>
    </>
  );
};
