import React, { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  X,
  Plus,
  Package,
  ClipboardList,
  LogOut,
  Upload,
  RefreshCw,
  Trash2,
  Edit3,
  Check,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { CATEGORIES, PALETTE } from '../data/products';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  deleteProduct,
  fetchCatalogProducts,
  fetchOrders,
  toggleProductActive,
  updateOrderStatus,
  updateVariantStock,
  uploadProductImage,
  upsertProductWithVariants,
} from '../services/inventory';
import {
  ColorOption,
  GenderFit,
  JerseyPattern,
  OrderRecord,
  OrderStatus,
  Product,
  SilhouetteType,
  SizeCode,
} from '../types';
import { formatArs } from '../utils/pricing';
import {
  buildFallbackStockMap,
  getProductTotalStock,
  getVariantStock,
  resolveProductImageUrl,
  variantKey,
} from '../utils/stock';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogChanged: () => Promise<void> | void;
}

const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const ALL_COLORS: ColorOption[] = Object.values(PALETTE);
const CATEGORY_OPTIONS = CATEGORIES.filter((c) => c.id !== 'todas');

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${base || 'producto'}-${Date.now().toString(36)}`;
}

interface ProductFormState {
  id?: string;
  sku: string;
  name: string;
  brandLine: string;
  category: Product['category'];
  fit: GenderFit;
  silhouette: SilhouetteType;
  pattern: JerseyPattern;
  image: string;
  fabric: string;
  gsm: number;
  composition: string;
  printReadyText: string;
  basePriceArs: number;
  selectedColorIds: string[];
  selectedSizes: SizeCode[];
  badge: string;
  description: string;
  isBestSeller: boolean;
  isActive: boolean;
  defaultStock: number;
  existingStockMap?: Record<string, number>;
  rating: number;
  reviewsCount: number;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  brandLine: 'Colección Oficial',
  category: 'titulares',
  fit: 'Unisex',
  silhouette: 'tshirt',
  pattern: 'sash',
  image: 'products/stitch-titular.png',
  fabric: 'Microfibra Dry-Fit',
  gsm: 165,
  composition: '100% Poliéster Respirable',
  printReadyText: 'Escudo Bordado, Dorsal Personalizado',
  basePriceArs: 89900,
  selectedColorIds: ['blanco'],
  selectedSizes: ['S', 'M', 'L', 'XL', 'XXL'],
  badge: '',
  description: '',
  isBestSeller: false,
  isActive: true,
  defaultStock: 10,
  rating: 5.0,
  reviewsCount: 0,
};

function productToForm(product: Product): ProductFormState {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    brandLine: product.brandLine,
    category: product.category,
    fit: product.fit,
    silhouette: product.silhouette,
    pattern: product.pattern,
    image: product.image,
    fabric: product.fabric,
    gsm: product.gsm,
    composition: product.composition,
    printReadyText: product.printReady.join(', '),
    basePriceArs: product.basePriceArs,
    selectedColorIds: product.colors.map((c) => c.id),
    selectedSizes: product.sizes,
    badge: product.badge ?? '',
    description: product.description,
    isBestSeller: Boolean(product.isBestSeller),
    isActive: product.isActive ?? true,
    defaultStock: 10,
    existingStockMap: product.stockByVariant,
    rating: product.rating,
    reviewsCount: product.reviewsCount,
  };
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  onCatalogChanged,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'productos' | 'pedidos'>('productos');
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editingStockProductId, setEditingStockProductId] = useState<string | null>(null);
  const [stockColorId, setStockColorId] = useState<string>('');
  const [stockDraft, setStockDraft] = useState<Record<string, number>>({});

  const [formState, setFormState] = useState<ProductFormState | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const loadAdminData = async () => {
    if (!supabase || !session) return;
    setLoadingData(true);
    try {
      const [catalogRes, ordersRes] = await Promise.all([
        fetchCatalogProducts(true),
        fetchOrders(),
      ]);
      setAdminProducts(catalogRes.products);
      setOrders(ordersRes);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error cargando datos admin.',
      });
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isOpen && session) {
      loadAdminData();
    }
  }, [isOpen, session]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setAuthError(error.message);
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const openStockEditor = (product: Product) => {
    if (editingStockProductId === product.id) {
      setEditingStockProductId(null);
      return;
    }
    setEditingStockProductId(product.id);
    setStockColorId(product.colors[0]?.id ?? '');
    setStockDraft({ ...product.stockByVariant });
  };

  const handleSaveStockGrid = async (product: Product) => {
    setFeedback(null);
    try {
      const updates: Promise<void>[] = [];
      for (const color of product.colors) {
        for (const size of product.sizes) {
          const key = variantKey(color.id, size);
          const nextQty = stockDraft[key] ?? 0;
          if (nextQty !== getVariantStock(product, color.id, size)) {
            updates.push(updateVariantStock(product.id, color.id, size, nextQty));
          }
        }
      }
      await Promise.all(updates);
      await loadAdminData();
      await onCatalogChanged();
      setFeedback({ type: 'ok', text: `Stock actualizado para "${product.name}".` });
      setEditingStockProductId(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar el stock.',
      });
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !formState) return;
    setUploadingImage(true);
    setFeedback(null);
    try {
      const url = await uploadProductImage(file);
      setFormState({ ...formState, image: url });
      setFeedback({ type: 'ok', text: 'Imagen subida a Supabase Storage.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error subiendo imagen.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    setFeedback(null);

    if (!formState.name.trim() || !formState.sku.trim()) {
      setFeedback({ type: 'err', text: 'Nombre y SKU son obligatorios.' });
      return;
    }
    if (formState.selectedColorIds.length === 0 || formState.selectedSizes.length === 0) {
      setFeedback({ type: 'err', text: 'Elegí al menos 1 color y 1 talle.' });
      return;
    }

    const colors = ALL_COLORS.filter((c) => formState.selectedColorIds.includes(c.id));
    const sizes = ALL_SIZES.filter((s) => formState.selectedSizes.includes(s));

    const stockMap: Record<string, number> = formState.existingStockMap
      ? { ...formState.existingStockMap }
      : buildFallbackStockMap({ colors, sizes }, formState.defaultStock);

    for (const c of colors) {
      for (const s of sizes) {
        const key = variantKey(c.id, s);
        if (stockMap[key] === undefined) {
          stockMap[key] = Math.max(0, formState.defaultStock);
        }
      }
    }

    const productPayload: Product = {
      id: formState.id ?? slugifyId(formState.name),
      sku: formState.sku.trim().toUpperCase(),
      name: formState.name.trim(),
      brandLine: formState.brandLine.trim() || 'Colección Oficial',
      category: formState.category,
      fit: formState.fit,
      silhouette: formState.silhouette,
      pattern: formState.pattern,
      image: formState.image.trim() || 'products/stitch-titular.png',
      fabric: formState.fabric.trim() || 'Microfibra Dry-Fit',
      gsm: Number(formState.gsm) || 165,
      composition: formState.composition.trim() || '100% Poliéster',
      printReady: formState.printReadyText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      basePriceArs: Math.max(0, Number(formState.basePriceArs) || 0),
      colors,
      sizes,
      badge: formState.badge.trim() || undefined,
      rating: formState.rating,
      reviewsCount: formState.reviewsCount,
      description: formState.description.trim(),
      isBestSeller: formState.isBestSeller,
      isActive: formState.isActive,
      stockByVariant: stockMap,
    };

    setSavingProduct(true);
    try {
      await upsertProductWithVariants(productPayload);
      setFormState(null);
      await loadAdminData();
      await onCatalogChanged();
      setFeedback({ type: 'ok', text: `Producto "${productPayload.name}" guardado.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando producto.',
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      await toggleProductActive(product.id, !(product.isActive ?? true));
      await loadAdminData();
      await onCatalogChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error cambiando visibilidad.',
      });
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`¿Eliminar "${product.name}"? (Si tiene pedidos asociados, conviene pausarlo en lugar de borrarlo).`)) {
      return;
    }
    try {
      await deleteProduct(product.id);
      await loadAdminData();
      await onCatalogChanged();
      setFeedback({ type: 'ok', text: 'Producto eliminado.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar (puede tener pedidos asociados; podés pausarlo).',
      });
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setFeedback(null);
    try {
      await updateOrderStatus(orderId, nextStatus);
      await loadAdminData();
      await onCatalogChanged();
      setFeedback({
        type: 'ok',
        text:
          nextStatus === 'cancelado'
            ? 'Pedido cancelado y stock reintegrado automáticamente.'
            : `Estado actualizado a "${nextStatus}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo cambiar el estado.',
      });
    }
  };

  return (
    <div className="backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={18} color="#C8102E" />
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Panel de Inventario y Pedidos</h2>
              <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                Piel de Gallina • Administración Supabase
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {session && (
              <button type="button" className="filter-pill" onClick={handleLogout}>
                <LogOut size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Salir ({session.user.email})
              </button>
            )}
            <button
              type="button"
              className="modal-close-btn"
              style={{ position: 'static' }}
              onClick={onClose}
              aria-label="Cerrar panel"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="admin-body">
          {!isSupabaseConfigured ? (
            <div style={{ padding: '24px 8px' }}>
              <div className="error-banner" style={{ marginBottom: 14 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Supabase todavía no está conectado.</strong>
                  <div style={{ marginTop: 4 }}>
                    Para activar inventario real, altas de productos y pedidos:
                  </div>
                </div>
              </div>
              <ol style={{ fontSize: 13.5, lineHeight: 1.7, color: 'var(--secondary)' }}>
                <li>Creá un proyecto gratuito en <strong>supabase.com</strong>.</li>
                <li>Pegá y ejecutá el contenido de <code>supabase/schema.sql</code> en el SQL Editor.</li>
                <li>En Authentication &rarr; Users, creá tu usuario administrador (email + contraseña).</li>
                <li>Copiá <code>.env.example</code> a <code>.env</code> con tu <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> (y agregalos como Secrets en GitHub para el deploy).</li>
              </ol>
            </div>
          ) : authLoading ? (
            <p style={{ textAlign: 'center', padding: 32 }}>Verificando sesión...</p>
          ) : !session ? (
            <form onSubmit={handleLogin} className="admin-login-box">
              <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>Acceso Administrador</h3>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                Ingresá con el usuario creado en Supabase Authentication.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input
                  type="email"
                  required
                  className="admin-input"
                  placeholder="Email administrador"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  type="password"
                  required
                  className="admin-input"
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {authError && (
                  <div className="error-banner">
                    <AlertCircle size={15} />
                    <span>{authError}</span>
                  </div>
                )}
                <button type="submit" className="btn-primary">
                  Ingresar al Panel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="admin-toolbar">
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`filter-pill ${activeTab === 'productos' ? 'active' : ''}`}
                    onClick={() => setActiveTab('productos')}
                  >
                    <Package size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                    Productos & Stock ({adminProducts.length})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${activeTab === 'pedidos' ? 'active' : ''}`}
                    onClick={() => setActiveTab('pedidos')}
                  >
                    <ClipboardList size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                    Pedidos ({orders.length})
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="filter-pill"
                    onClick={loadAdminData}
                    disabled={loadingData}
                  >
                    <RefreshCw size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                    {loadingData ? 'Actualizando...' : 'Actualizar'}
                  </button>
                  {activeTab === 'productos' && !formState && (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '7px 14px', fontSize: 12 }}
                      onClick={() => setFormState({ ...EMPTY_FORM })}
                    >
                      <Plus size={14} />
                      Nuevo Producto
                    </button>
                  )}
                </div>
              </div>

              {feedback && (
                <div
                  className={feedback.type === 'ok' ? 'ok-banner' : 'error-banner'}
                  style={{ marginBottom: 14 }}
                >
                  {feedback.type === 'ok' ? <Check size={16} /> : <AlertCircle size={16} />}
                  <span>{feedback.text}</span>
                </div>
              )}

              {activeTab === 'productos' ? (
                formState ? (
                  <form onSubmit={handleSaveProductForm} className="admin-form-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0, fontSize: 17 }}>
                        {formState.id ? 'Editar Producto' : 'Agregar Nuevo Producto'}
                      </h3>
                      <button
                        type="button"
                        className="filter-pill"
                        onClick={() => setFormState(null)}
                      >
                        Cancelar
                      </button>
                    </div>

                    <div className="admin-form-grid">
                      <label className="admin-field">
                        <span>Nombre *</span>
                        <input
                          className="admin-input"
                          required
                          value={formState.name}
                          onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        />
                      </label>
                      <label className="admin-field">
                        <span>SKU *</span>
                        <input
                          className="admin-input"
                          required
                          value={formState.sku}
                          onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
                        />
                      </label>
                      <label className="admin-field">
                        <span>Categoría</span>
                        <select
                          className="admin-input"
                          value={formState.category}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              category: e.target.value as Product['category'],
                            })
                          }
                        >
                          {CATEGORY_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="admin-field">
                        <span>Corte / Género</span>
                        <select
                          className="admin-input"
                          value={formState.fit}
                          onChange={(e) =>
                            setFormState({ ...formState, fit: e.target.value as GenderFit })
                          }
                        >
                          <option value="Unisex">Unisex</option>
                          <option value="Hombre">Hombre</option>
                          <option value="Mujer">Mujer</option>
                          <option value="Niños">Niños</option>
                        </select>
                      </label>
                      <label className="admin-field">
                        <span>Precio base (ARS) *</span>
                        <input
                          type="number"
                          min={0}
                          className="admin-input"
                          required
                          value={formState.basePriceArs}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              basePriceArs: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="admin-field">
                        <span>Línea / Colección</span>
                        <input
                          className="admin-input"
                          value={formState.brandLine}
                          onChange={(e) => setFormState({ ...formState, brandLine: e.target.value })}
                        />
                      </label>
                      <label className="admin-field">
                        <span>Tela</span>
                        <input
                          className="admin-input"
                          value={formState.fabric}
                          onChange={(e) => setFormState({ ...formState, fabric: e.target.value })}
                        />
                      </label>
                      <label className="admin-field">
                        <span>Gramaje (g/m²)</span>
                        <input
                          type="number"
                          min={80}
                          className="admin-input"
                          value={formState.gsm}
                          onChange={(e) =>
                            setFormState({ ...formState, gsm: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label className="admin-field">
                        <span>Composición</span>
                        <input
                          className="admin-input"
                          value={formState.composition}
                          onChange={(e) =>
                            setFormState({ ...formState, composition: e.target.value })
                          }
                        />
                      </label>
                      <label className="admin-field">
                        <span>Badge / Etiqueta (opcional)</span>
                        <input
                          className="admin-input"
                          placeholder="Ej: Nueva Temporada"
                          value={formState.badge}
                          onChange={(e) => setFormState({ ...formState, badge: e.target.value })}
                        />
                      </label>
                      {!formState.id && (
                        <label className="admin-field">
                          <span>Stock inicial por variante</span>
                          <input
                            type="number"
                            min={0}
                            className="admin-input"
                            value={formState.defaultStock}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                defaultStock: Math.max(0, Number(e.target.value)),
                              })
                            }
                          />
                        </label>
                      )}
                      <label className="admin-field">
                        <span>Detalles (separados por coma)</span>
                        <input
                          className="admin-input"
                          value={formState.printReadyText}
                          onChange={(e) =>
                            setFormState({ ...formState, printReadyText: e.target.value })
                          }
                        />
                      </label>
                    </div>

                    <div className="admin-field" style={{ marginTop: 12 }}>
                      <span>Imagen del producto (subí archivo o pegá URL)</span>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                          className="admin-input"
                          style={{ flex: 1, minWidth: 220 }}
                          value={formState.image}
                          onChange={(e) => setFormState({ ...formState, image: e.target.value })}
                        />
                        <label className="btn-secondary" style={{ padding: '7px 12px', fontSize: 12, cursor: 'pointer' }}>
                          <Upload size={14} />
                          {uploadingImage ? 'Subiendo...' : 'Subir foto'}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={uploadingImage}
                            onChange={handleUploadImage}
                          />
                        </label>
                        {formState.image && (
                          <img
                            src={resolveProductImageUrl(formState.image)}
                            alt="Preview"
                            style={{ width: 42, height: 42, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 4 }}
                          />
                        )}
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Colores</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {ALL_COLORS.map((c) => {
                          const checked = formState.selectedColorIds.includes(c.id);
                          return (
                            <label key={c.id} className="filter-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: checked ? 'var(--primary-soft)' : '#fff', borderColor: checked ? 'var(--primary)' : 'var(--border)' }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? formState.selectedColorIds.filter((id) => id !== c.id)
                                    : [...formState.selectedColorIds, c.id];
                                  setFormState({ ...formState, selectedColorIds: next });
                                }}
                              />
                              <span style={{ width: 12, height: 12, borderRadius: 99, background: c.hex, border: '1px solid #1a1a1a' }} />
                              {c.name}
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Talles</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {ALL_SIZES.map((sz) => {
                          const active = formState.selectedSizes.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              className={`filter-pill ${active ? 'active' : ''}`}
                              onClick={() => {
                                const next = active
                                  ? formState.selectedSizes.filter((s) => s !== sz)
                                  : [...formState.selectedSizes, sz];
                                setFormState({ ...formState, selectedSizes: next });
                              }}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="admin-field" style={{ marginTop: 12 }}>
                      <span>Descripción</span>
                      <textarea
                        rows={3}
                        className="admin-input"
                        value={formState.description}
                        onChange={(e) =>
                          setFormState({ ...formState, description: e.target.value })
                        }
                      />
                    </label>

                    <div style={{ display: 'flex', gap: 16, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                      <label style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={formState.isBestSeller}
                          onChange={(e) =>
                            setFormState({ ...formState, isBestSeller: e.target.checked })
                          }
                        />
                        Destacada (Más elegida)
                      </label>
                      <label style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={formState.isActive}
                          onChange={(e) =>
                            setFormState({ ...formState, isActive: e.target.checked })
                          }
                        />
                        Visible en catálogo público
                      </label>
                      <button
                        type="submit"
                        className="btn-primary"
                        style={{ marginLeft: 'auto' }}
                        disabled={savingProduct}
                      >
                        {savingProduct ? 'Guardando...' : 'Guardar Producto'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {adminProducts.map((product) => {
                      const totalStock = getProductTotalStock(product);
                      const isEditingStock = editingStockProductId === product.id;

                      return (
                        <div key={product.id} className="admin-row-card">
                          <div className="admin-row-main">
                            <img
                              src={resolveProductImageUrl(product.image)}
                              alt={product.name}
                              style={{ width: 52, height: 52, objectFit: 'contain', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 4 }}
                            />
                            <div style={{ flex: 1, minWidth: 200 }}>
                              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--secondary)' }}>
                                {product.name}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                                {product.sku} • {formatArs(product.basePriceArs)} • Stock total:{' '}
                                <strong style={{ color: totalStock > 0 ? 'var(--secondary)' : 'var(--primary)' }}>
                                  {totalStock} u.
                                </strong>{' '}
                                • {product.isActive ? 'Activa' : 'Pausada'}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className={`filter-pill ${isEditingStock ? 'active' : ''}`}
                                onClick={() => openStockEditor(product)}
                              >
                                Stock por talle
                              </button>
                              <button
                                type="button"
                                className="filter-pill"
                                onClick={() => setFormState(productToForm(product))}
                              >
                                <Edit3 size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                Editar
                              </button>
                              <button
                                type="button"
                                className="filter-pill"
                                onClick={() => handleToggleActive(product)}
                              >
                                {product.isActive ? 'Pausar' : 'Activar'}
                              </button>
                              <button
                                type="button"
                                className="filter-pill"
                                style={{ color: 'var(--primary)' }}
                                onClick={() => handleDeleteProduct(product)}
                                title="Eliminar"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {isEditingStock && (
                            <div className="admin-stock-editor">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                  {product.colors.map((c) => (
                                    <button
                                      key={c.id}
                                      type="button"
                                      className={`filter-pill ${stockColorId === c.id ? 'active' : ''}`}
                                      onClick={() => setStockColorId(c.id)}
                                    >
                                      {c.name}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  style={{ padding: '6px 12px', fontSize: 12 }}
                                  onClick={() => handleSaveStockGrid(product)}
                                >
                                  Guardar cambios de stock
                                </button>
                              </div>

                              <div className="matrix-grid" style={{ margin: 0 }}>
                                {product.sizes.map((size) => {
                                  const key = variantKey(stockColorId, size);
                                  return (
                                    <div key={size} className="matrix-cell">
                                      <span className="matrix-size-label">{size}</span>
                                      <input
                                        type="number"
                                        min={0}
                                        className="admin-input"
                                        style={{ textAlign: 'center', padding: '4px 6px' }}
                                        value={stockDraft[key] ?? 0}
                                        onChange={(e) =>
                                          setStockDraft({
                                            ...stockDraft,
                                            [key]: Math.max(0, Number(e.target.value) || 0),
                                          })
                                        }
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : orders.length === 0 ? (
                <p style={{ textAlign: 'center', padding: 32, color: 'var(--text-soft)' }}>
                  Todavía no hay pedidos registrados.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {orders.map((order) => (
                    <div key={order.id} className="admin-row-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                        <div>
                          <strong style={{ fontSize: 15 }}>Pedido #{order.orderNumber}</strong>{' '}
                          <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                            • {new Date(order.createdAt).toLocaleString('es-AR')}
                          </span>
                          <div style={{ fontSize: 13, marginTop: 2 }}>
                            <strong>{order.customerName}</strong> • {order.customerPhone}
                            {order.customerEmail ? ` • ${order.customerEmail}` : ''}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <strong className="font-display" style={{ fontSize: 16 }}>
                            {formatArs(order.totalArs)}
                          </strong>
                          <select
                            className="sort-select"
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                          >
                            <option value="pendiente">Pendiente</option>
                            <option value="pagado">Pagado</option>
                            <option value="enviado">Enviado</option>
                            <option value="cancelado">Cancelado (devuelve stock)</option>
                          </select>
                        </div>
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                        {order.items.map((it) => (
                          <div key={it.id}>
                            {it.quantity}x {it.productName} ({it.colorName}, Talle {it.size}) —{' '}
                            {formatArs(it.unitPriceArs * it.quantity)}
                          </div>
                        ))}
                        <div style={{ marginTop: 4, color: 'var(--text-soft)' }}>
                          Envío: {order.shippingZone.toUpperCase()} ({formatArs(order.shippingArs)}) •
                          Pago: {order.paymentMethod}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
