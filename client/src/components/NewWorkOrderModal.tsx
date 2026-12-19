import { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Check,
  Gift,
  Minus,
  Plus,
  Sparkles,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch, formatTL, getPriceForVehicle } from '../api';
import {
  VEHICLE_TYPES,
  VEHICLE_TYPE_LABELS,
  type CatalogItem,
  type EvaluatedCampaign,
  type Vehicle,
  type VehicleType,
} from '../types';

interface Props {
  catalog: CatalogItem[];
  onClose: () => void;
  onCreated: () => void;
}

export function NewWorkOrderModal({ catalog, onClose, onCreated }: Props) {
  const [plate, setPlate] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('SEDAN');
  const [brandModel, setBrandModel] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [existingVehicle, setExistingVehicle] = useState<Vehicle | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [eligibleCampaigns, setEligibleCampaigns] = useState<EvaluatedCampaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeCatalog = useMemo(() => catalog.filter((c) => c.isActive), [catalog]);
  const services = useMemo(() => activeCatalog.filter((c) => c.type === 'SERVICE'), [activeCatalog]);
  const products = useMemo(() => activeCatalog.filter((c) => c.type === 'PRODUCT'), [activeCatalog]);

  // Plaka yazıldıkça kayıtlı aracı otomatik sorgula
  useEffect(() => {
    const cleaned = plate.replace(/[^a-zA-Z0-9]/g, '');
    if (cleaned.length < 5) {
      setExistingVehicle(null);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<Vehicle | null>(`/api/vehicles/by-plate/${encodeURIComponent(plate)}`)
        .then((v) => {
          if (v) {
            setExistingVehicle(v);
            setVehicleType(v.vehicleType);
            if (v.brandModel) setBrandModel(v.brandModel);
            if (v.customerName) setCustomerName(v.customerName);
            if (v.customerPhone) setCustomerPhone(v.customerPhone);
          } else {
            setExistingVehicle(null);
          }
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [plate]);

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([catalogItemId, quantity]) => ({ catalogItemId, quantity })),
    [cart]
  );

  // Sepet veya araç değiştikçe aktif kampanyaları otomatik kontrol et
  useEffect(() => {
    if (cartItems.length === 0) {
      setEligibleCampaigns([]);
      setSelectedCampaignId(null);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ washCount: number; eligibleCampaigns: EvaluatedCampaign[] }>(
        '/api/campaigns/evaluate',
        {
          method: 'POST',
          body: JSON.stringify({
            plate,
            vehicleType,
            items: cartItems,
            washCount: existingVehicle?.washCount ?? 0,
          }),
        }
      )
        .then((res) => {
          setEligibleCampaigns(res.eligibleCampaigns);
          if (
            selectedCampaignId &&
            !res.eligibleCampaigns.some((c) => c.campaignId === selectedCampaignId)
          ) {
            setSelectedCampaignId(null);
          }
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [cartItems, vehicleType, plate, existingVehicle, selectedCampaignId]);

  const subtotal = useMemo(() => {
    return cartItems.reduce((sum, line) => {
      const item = catalog.find((c) => c.id === line.catalogItemId);
      if (!item) return sum;
      return sum + getPriceForVehicle(item, vehicleType) * line.quantity;
    }, 0);
  }, [cartItems, catalog, vehicleType]);

  const appliedCampaign = eligibleCampaigns.find((c) => c.campaignId === selectedCampaignId) || null;
  const discountAmount = appliedCampaign?.discountAmount ?? 0;
  const totalAmount = Math.max(0, subtotal - discountAmount);

  const toggleService = (id: string) => {
    setCart((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = 1;
      return next;
    });
  };

  const adjustQty = (id: string, delta: number) => {
    setCart((prev) => {
      const curr = prev[id] || 0;
      const nextVal = Math.max(0, curr + delta);
      const next = { ...prev };
      if (nextVal === 0) delete next[id];
      else next[id] = nextVal;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim()) {
      setError('Lütfen araç plakasını girin.');
      return;
    }
    if (cartItems.length === 0) {
      setError('Lütfen en az bir hizmet veya ürün seçin.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiFetch('/api/work-orders', {
        method: 'POST',
        body: JSON.stringify({
          plate: plate.trim(),
          vehicleType,
          brandModel,
          customerName,
          customerPhone,
          notes,
          items: cartItems,
          appliedCampaignId: selectedCampaignId,
        }),
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white w-full sm:max-w-2xl max-h-[94dvh] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Üst Başlık */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Car className="w-5 h-5 text-sky-400" />
            <h2 className="font-bold text-base">Yeni Araç Girişi & Adisyon</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form İçeriği */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}

          {/* Plaka & Kayıtlı Müşteri Bilgisi */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Araç Plakası *
            </label>
            <div className="flex items-stretch rounded-2xl border-2 border-slate-900 overflow-hidden bg-white focus-within:ring-4 focus-within:ring-sky-200">
              <div className="bg-blue-700 text-white font-bold text-xs px-3 flex flex-col items-center justify-center select-none">
                <span>TR</span>
              </div>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="34 ABC 123"
                autoFocus
                className="flex-1 px-4 py-3 font-mono font-bold text-xl tracking-wider uppercase outline-none"
              />
            </div>

            {existingVehicle && (
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-sm">
                <div className="flex items-center gap-2 text-emerald-800 font-medium">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>Kayıtlı araç bulundu!</span>
                </div>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                  {existingVehicle.washCount} Yıkama
                </span>
              </div>
            )}
          </div>

          {/* Araç Tipi Seçimi */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Araç Tipi
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {VEHICLE_TYPES.map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => setVehicleType(vt)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition ${
                    vehicleType === vt
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {VEHICLE_TYPE_LABELS[vt]}
                </button>
              ))}
            </div>
          </div>

          {/* Opsiyonel Müşteri & Araç Bilgileri */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Marka / Model</label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="Örn: VW Passat"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 focus:border-sky-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Müşteri Adı</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Örn: Ahmet Bey"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 focus:border-sky-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Telefon (WhatsApp)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="05XX XXX XX XX"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 focus:border-sky-500 outline-none"
              />
            </div>
          </div>

          {/* Hizmet Seçimi */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Yıkama & Bakım Hizmetleri ({VEHICLE_TYPE_LABELS[vehicleType]} Fiyatları)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {services.map((srv) => {
                const selected = Boolean(cart[srv.id]);
                const price = getPriceForVehicle(srv, vehicleType);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv.id)}
                    className={`min-h-[54px] p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition active:scale-[0.98] ${
                      selected
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                          selected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </div>
                      <span className="font-semibold text-sm text-slate-900">{srv.name}</span>
                    </div>
                    <span className="font-bold text-sm text-slate-900 shrink-0">
                      {formatTL(price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ekstra Ürünler */}
          {products.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Ekstra Ürünler (Koku, Cam Suyu, İçecek vb.)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {products.map((prod) => {
                  const qty = cart[prod.id] || 0;
                  const price = getPriceForVehicle(prod, vehicleType);
                  return (
                    <div
                      key={prod.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        qty > 0 ? 'bg-amber-50/70 border-amber-400' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900">{prod.name}</div>
                        <div className="text-xs text-slate-500">
                          {formatTL(price)}
                          {prod.stockQuantity !== null && ` • Stok: ${prod.stockQuantity}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustQty(prod.id, -1)}
                          className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-6 text-center font-bold text-sm">{qty}</span>
                        <button
                          type="button"
                          onClick={() => adjustQty(prod.id, 1)}
                          className="w-11 h-11 rounded-xl bg-slate-900 text-white hover:bg-slate-800 flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Otomatik Kampanya Algılama */}
          {eligibleCampaigns.length > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <Sparkles className="w-5 h-5 text-amber-600" />
                <span>Uygun Kampanya Bulundu!</span>
              </div>
              <div className="space-y-2">
                {eligibleCampaigns.map((camp) => {
                  const isApplied = selectedCampaignId === camp.campaignId;
                  return (
                    <div
                      key={camp.campaignId}
                      className="bg-white rounded-xl p-3 border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
                          {camp.campaignType === 'FREE_ITEM' ? (
                            <Gift className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Tag className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span className="truncate">{camp.name}</span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{camp.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedCampaignId(isApplied ? null : camp.campaignId)
                        }
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 transition ${
                          isApplied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-500 text-white hover:bg-amber-600'
                        }`}
                      >
                        {isApplied ? 'Uygulandı ✓' : 'Uygula'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Özel Not */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              İş Emri Notu (Opsiyonel)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Örn: Bagaj temizlenecek, kokuyu vanilya koyun..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 focus:border-sky-500 outline-none"
            />
          </div>
        </form>

        {/* Alt Toplam & Kaydet Çubuğu */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4 shrink-0 safe-bottom">
          <div>
            {discountAmount > 0 && (
              <div className="text-xs text-emerald-700 font-semibold">
                İndirim: -{formatTL(discountAmount)}
              </div>
            )}
            <div className="text-xs text-slate-500">Toplam Tutar</div>
            <div className="text-2xl font-extrabold text-slate-900">{formatTL(totalAmount)}</div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="min-h-[52px] px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold text-base shadow-lg shadow-sky-600/25 transition disabled:opacity-50"
          >
            {submitting ? 'Kaydediliyor...' : 'Sıraya Al'}
          </button>
        </div>
      </div>
    </div>
  );
}
