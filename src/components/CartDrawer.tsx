import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, Truck, MessageCircle, CheckCircle2 } from 'lucide-react';
import { CartItem, Product } from '../types';
import {
  formatArs,
  getTierForQuantity,
  getUnitPriceForQuantity,
} from '../utils/pricing';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  products: Product[];
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  products,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}) => {
  const [shippingZone, setShippingZone] = useState<'retiro' | 'amba' | 'interior'>('amba');
  const [paymentMethod, setPaymentMethod] = useState<'transferencia' | 'mercadopago'>('transferencia');
  const [orderDone, setOrderDone] = useState(false);

  if (!isOpen) return null;

  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const globalTier = getTierForQuantity(totalUnits || 1);

  const subtotalAfterVolume = items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return sum;
    const unitPrice = getUnitPriceForQuantity(product.basePriceArs, totalUnits);
    return sum + unitPrice * item.quantity;
  }, 0);

  const transferDiscount =
    paymentMethod === 'transferencia' ? Math.round(subtotalAfterVolume * 0.1) : 0;

  const shippingCost =
    totalUnits === 0
      ? 0
      : shippingZone === 'retiro'
        ? 0
        : shippingZone === 'amba'
          ? subtotalAfterVolume >= 120000
            ? 0
            : 5900
          : subtotalAfterVolume >= 180000
            ? 0
            : 9800;

  const finalTotal = subtotalAfterVolume - transferDiscount + shippingCost;

  const handleCheckout = () => {
    setOrderDone(true);
    setTimeout(() => {
      onClearCart();
      setOrderDone(false);
      onClose();
    }, 2400);
  };

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--secondary)' }}>
              Tu Pedido ({totalUnits} {totalUnits === 1 ? 'camiseta' : 'camisetas'})
            </h2>
            {totalUnits > 0 && (
              <span style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700 }}>
                {globalTier.discountPct > 0
                  ? `Descuento pack activo: ${globalTier.discountPct}% OFF en todo el carrito`
                  : 'Sumá 6 camisetas o más para activar 10% OFF'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: '1.5px solid var(--secondary)',
              background: '#fff',
              borderRadius: 4,
              width: 32,
              height: 32,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: 'var(--secondary)',
            }}
            aria-label="Cerrar carrito"
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {orderDone ? (
            <div style={{ textAlign: 'center', padding: '48px 16px' }}>
              <CheckCircle2 size={54} color="#C8102E" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 8px', fontSize: 20 }}>¡Pedido confirmado!</h3>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
                Recibimos tu orden en Piel de Gallina. Te enviamos el detalle y el seguimiento
                por WhatsApp y correo.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 16px', color: 'var(--text-soft)' }}>
              <p style={{ fontSize: 15, fontWeight: 700, marginBottom: 8, color: 'var(--secondary)' }}>
                Todavía no agregaste camisetas
              </p>
              <p style={{ fontSize: 13 }}>
                Elegí titulares, suplentes o retro y combiná talles para obtener hasta 35% OFF.
              </p>
            </div>
          ) : (
            <>
              {items.map((item, idx) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const color =
                  product.colors.find((c) => c.id === item.colorId) ?? product.colors[0];
                const unitPrice = getUnitPriceForQuantity(
                  product.basePriceArs,
                  totalUnits
                );

                return (
                  <div
                    key={`${item.productId}-${item.colorId}-${item.size}`}
                    className="cart-item-row"
                  >
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 4,
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}${product.image}`}
                        alt={product.name}
                        style={{
                          width: 52,
                          height: 52,
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--secondary)' }}>
                        {product.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-soft)', margin: '2px 0 8px' }}>
                        {color.name} • Talle <strong>{item.size}</strong> •{' '}
                        {formatArs(unitPrice)} c/u
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            className="qty-step-btn"
                            onClick={() => onUpdateQty(idx, -1)}
                          >
                            <Minus size={12} />
                          </button>
                          <span style={{ fontSize: 13, fontWeight: 700, minWidth: 20, textAlign: 'center' }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            className="qty-step-btn"
                            onClick={() => onUpdateQty(idx, 1)}
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <strong className="font-display" style={{ fontSize: 14.5 }}>
                            {formatArs(unitPrice * item.quantity)}
                          </strong>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(idx)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#C8102E',
                              cursor: 'pointer',
                              padding: 2,
                            }}
                            aria-label="Eliminar ítem"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div style={{ marginTop: 18 }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Truck size={14} /> ENVÍO EN ARGENTINA
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="shipping"
                        checked={shippingZone === 'retiro'}
                        onChange={() => setShippingZone('retiro')}
                      />{' '}
                      Retiro en Núñez / Belgrano (CABA)
                    </span>
                    <strong>Gratis</strong>
                  </label>
                  <label style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="shipping"
                        checked={shippingZone === 'amba'}
                        onChange={() => setShippingZone('amba')}
                      />{' '}
                      Moto / Andreani AMBA (24 hs)
                    </span>
                    <strong>{subtotalAfterVolume >= 120000 ? 'Gratis' : formatArs(5900)}</strong>
                  </label>
                  <label style={{ fontSize: 12.5, display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>
                      <input
                        type="radio"
                        name="shipping"
                        checked={shippingZone === 'interior'}
                        onChange={() => setShippingZone('interior')}
                      />{' '}
                      Correo Argentino / Andreani Interior
                    </span>
                    <strong>{subtotalAfterVolume >= 180000 ? 'Gratis' : formatArs(9800)}</strong>
                  </label>
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
                  MEDIO DE PAGO
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className={`filter-pill ${paymentMethod === 'transferencia' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('transferencia')}
                  >
                    Transferencia (-10%)
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${paymentMethod === 'mercadopago' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('mercadopago')}
                  >
                    Mercado Pago (3 s/i)
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && !orderDone && (
          <div className="drawer-footer">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
              <span>Subtotal camisetas</span>
              <span>{formatArs(subtotalAfterVolume)}</span>
            </div>
            {transferDiscount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--primary)', fontWeight: 700, marginBottom: 4 }}>
                <span>10% OFF Transferencia</span>
                <span>-{formatArs(transferDiscount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
              <span>Envío</span>
              <span>{shippingCost === 0 ? 'Gratis' : formatArs(shippingCost)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 19, fontWeight: 700, marginBottom: 12 }}>
              <span className="font-display">Total</span>
              <span className="font-display">{formatArs(finalTotal)}</span>
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', marginBottom: 8 }}
              onClick={handleCheckout}
            >
              Finalizar Compra
            </button>
            <a
              href={`https://wa.me/5491100000000?text=${encodeURIComponent(
                `Hola Piel de Gallina! Quiero confirmar mi pedido de ${totalUnits} camisetas por ${formatArs(finalTotal)}.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ width: '100%', fontSize: 12.5, padding: '9px 14px' }}
            >
              <MessageCircle size={16} />
              Consultar por WhatsApp
            </a>
          </div>
        )}
      </aside>
    </div>
  );
};
