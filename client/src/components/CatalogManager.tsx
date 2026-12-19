import { useState } from 'react';
import { Package, Pencil, Plus, Power, Wrench, X } from 'lucide-react';
import { apiFetch, formatTL } from '../api';
import {
  VEHICLE_TYPES,
  VEHICLE_TYPE_LABELS,
  type CatalogItem,
} from '../types';

interface Props {
  catalog: CatalogItem[];
  onRefresh: () => void;
}

const DEFAULT_SERVICE_PRICES: Record<string, number> = {
  SEDAN: 400,
  HATCHBACK: 380,
  SUV: 500,
  COMMERCIAL: 600,
  MOTORCYCLE: 200,
};

export function CatalogManager({ catalog, onRefresh }: Props) {
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState<'SERVICE' | 'PRODUCT'>('SERVICE');
  const [prices, setPrices] = useState<Record<string, number>>({ ...DEFAULT_SERVICE_PRICES });
  const [productPrice, setProductPrice] = useState('100');
  const [stockQuantity, setStockQuantity] = useState('20');
  const [saving, setSaving] = useState(false);

  const openNew = (defaultType: 'SERVICE' | 'PRODUCT') => {
    setEditing(null);
    setName('');
    setType(defaultType);
    setPrices({ ...DEFAULT_SERVICE_PRICES });
    setProductPrice('100');
    setStockQuantity('20');
    setShowForm(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditing(item);
    setName(item.name);
    setType(item.type);
    if (item.type === 'SERVICE') {
      setPrices({ ...DEFAULT_SERVICE_PRICES, ...item.pricesByVehicleType });
    } else {
      setProductPrice(String(item.pricesByVehicleType.DEFAULT ?? 0));
      setStockQuantity(String(item.stockQuantity ?? 0));
    }
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type,
        pricesByVehicleType:
          type === 'SERVICE' ? prices : { DEFAULT: Number(productPrice) || 0 },
        stockQuantity: type === 'PRODUCT' ? Number(stockQuantity) || 0 : null,
      };
      if (editing) {
        await apiFetch(`/api/catalog/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/catalog', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: CatalogItem) => {
    try {
      await apiFetch(`/api/catalog/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Güncellenemedi.');
    }
  };

  const services = catalog.filter((c) => c.type === 'SERVICE');
  const products = catalog.filter((c) => c.type === 'PRODUCT');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Hizmet & Ürün Kataloğu</h2>
          <p className="text-sm text-slate-500">
            Araç tipine göre yıkama fiyatlarını ve ürün stoklarını yönetin.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openNew('SERVICE')}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white font-semibold text-sm flex items-center gap-2 hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> Yeni Hizmet
          </button>
          <button
            type="button"
            onClick={() => openNew('PRODUCT')}
            className="min-h-[44px] px-4 rounded-xl bg-sky-600 text-white font-semibold text-sm flex items-center gap-2 hover:bg-sky-700"
          >
            <Plus className="w-4 h-4" /> Yeni Ürün
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
          <Wrench className="w-4 h-4" /> Yıkama & Bakım Hizmetleri ({services.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((srv) => (
            <div
              key={srv.id}
              className={`bg-white rounded-2xl border p-4 space-y-3 ${
                srv.isActive ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{srv.name}</span>
                  {!srv.isActive && (
                    <span className="ml-2 text-xs bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                      Pasif
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(srv)}
                    className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(srv)}
                    title={srv.isActive ? 'Pasife Al' : 'Aktifleştir'}
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      srv.isActive
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                    }`}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-center">
                {VEHICLE_TYPES.map((vt) => (
                  <div key={vt} className="bg-slate-50 rounded-xl py-1.5 px-1 border border-slate-100">
                    <div className="text-[10px] font-medium text-slate-500 truncate">
                      {VEHICLE_TYPE_LABELS[vt]}
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {formatTL(srv.pricesByVehicleType[vt] ?? 0)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
          <Package className="w-4 h-4" /> Ekstra Ürünler & Stok ({products.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {products.map((prod) => (
            <div
              key={prod.id}
              className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                prod.isActive ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
              }`}
            >
              <div>
                <div className="font-bold text-slate-900">{prod.name}</div>
                <div className="text-sm font-extrabold text-sky-700 mt-0.5">
                  {formatTL(prod.pricesByVehicleType.DEFAULT ?? 0)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Stok: <strong className="text-slate-800">{prod.stockQuantity ?? 0}</strong> adet
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(prod)}
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(prod)}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                    prod.isActive
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-lg sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <h3 className="font-bold">
                {editing ? 'Katalog Öğesini Düzenle' : type === 'SERVICE' ? 'Yeni Hizmet Ekle' : 'Yeni Ürün Ekle'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 safe-bottom">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Adı</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={type === 'SERVICE' ? 'Örn: Pasta Cila' : 'Örn: Araç Kokusu'}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 outline-none focus:border-sky-500"
                />
              </div>

              {type === 'SERVICE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-2">
                    Araç Tipine Göre Fiyat Matrisi (TL)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {VEHICLE_TYPES.map((vt) => (
                      <div key={vt}>
                        <label className="block text-xs text-slate-600 mb-1">
                          {VEHICLE_TYPE_LABELS[vt]}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prices[vt] ?? 0}
                          onChange={(e) =>
                            setPrices((prev) => ({ ...prev, [vt]: Number(e.target.value) || 0 }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 outline-none focus:border-sky-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      Satış Fiyatı (TL)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={productPrice}
                      onChange={(e) => setProductPrice(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      Stok Adedi
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold transition"
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
