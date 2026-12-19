import { useState } from 'react';
import { Gift, Pause, Play, Plus, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { apiFetch } from '../api';
import {
  CAMPAIGN_TYPE_LABELS,
  type Campaign,
  type CampaignType,
  type CatalogItem,
} from '../types';

interface Props {
  campaigns: Campaign[];
  catalog: CatalogItem[];
  onRefresh: () => void;
}

export function CampaignManager({ campaigns, catalog, onRefresh }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [campaignType, setCampaignType] = useState<CampaignType>('LOYALTY_COUNT');
  const [triggerWashCount, setTriggerWashCount] = useState('5');
  const [discountValue, setDiscountValue] = useState('50');
  const [targetItemIds, setTargetItemIds] = useState<string[]>([]);
  const [freeItemId, setFreeItemId] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleTargetItem = (id: string) => {
    setTargetItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          campaignType,
          triggerWashCount: campaignType === 'LOYALTY_COUNT' ? Number(triggerWashCount) || 5 : null,
          discountValue: campaignType === 'FREE_ITEM' ? 0 : Number(discountValue) || 0,
          targetItemIds,
          freeItemId: campaignType === 'FREE_ITEM' ? freeItemId || null : null,
          validUntil: validUntil || null,
          isActive: true,
        }),
      });
      setShowModal(false);
      setName('');
      setTargetItemIds([]);
      setFreeItemId('');
      setValidUntil('');
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kampanya eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (camp: Campaign) => {
    try {
      await apiFetch(`/api/campaigns/${camp.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !camp.isActive }),
      });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Durum değiştirilemedi.');
    }
  };

  const handleDelete = async (camp: Campaign) => {
    if (!confirm(`"${camp.name}" kampanyası silinsin mi?`)) return;
    try {
      await apiFetch(`/api/campaigns/${camp.id}`, { method: 'DELETE' });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Kampanya silinemedi.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Kampanya & Sadakat Motoru</h2>
          <p className="text-sm text-slate-500">
            Müşteri sadakat kuralları, indirimler ve hediye hizmet kampanyalarını yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Yeni Kampanya
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
          Henüz tanımlı kampanya yok.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => {
            const freeItem = catalog.find((c) => c.id === camp.freeItemId);
            return (
              <div
                key={camp.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 transition ${
                  camp.isActive ? 'border-amber-200 shadow-xs' : 'border-slate-200 opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        camp.isActive ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {camp.campaignType === 'FREE_ITEM' ? (
                        <Gift className="w-5 h-5" />
                      ) : camp.campaignType === 'LOYALTY_COUNT' ? (
                        <Sparkles className="w-5 h-5" />
                      ) : (
                        <Tag className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 leading-snug">{camp.name}</h3>
                      <span className="inline-block text-xs font-semibold text-slate-500 mt-0.5">
                        {CAMPAIGN_TYPE_LABELS[camp.campaignType]}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                      camp.isActive
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {camp.isActive ? 'Aktif' : 'Durduruldu'}
                  </span>
                </div>

                <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 space-y-1">
                  {camp.campaignType === 'LOYALTY_COUNT' && (
                    <div>
                      Tetikleyici: Her <strong>{camp.triggerWashCount}</strong> tamamlanan yıkamadan
                      sonra <strong>%{camp.discountValue}</strong> indirim
                    </div>
                  )}
                  {camp.campaignType === 'DISCOUNT_PERCENT' && (
                    <div>
                      İndirim Oranı: <strong>%{camp.discountValue}</strong>
                    </div>
                  )}
                  {camp.campaignType === 'DISCOUNT_FIXED' && (
                    <div>
                      İndirim Tutarı: <strong>{camp.discountValue} TL</strong>
                    </div>
                  )}
                  {camp.campaignType === 'FREE_ITEM' && (
                    <div>
                      Hediye Ürün/Hizmet: <strong>{freeItem?.name || 'Seçili öğe'}</strong>
                    </div>
                  )}
                  {camp.targetItemIds.length > 0 && (
                    <div>
                      Geçerli Öğeler:{' '}
                      {camp.targetItemIds
                        .map((id) => catalog.find((c) => c.id === id)?.name)
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                  {camp.validUntil && (
                    <div>
                      Bitiş Tarihi: {new Date(camp.validUntil).toLocaleDateString('tr-TR')}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleActive(camp)}
                    className={`flex-1 min-h-[44px] rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 transition ${
                      camp.isActive
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {camp.isActive ? (
                      <>
                        <Pause className="w-4 h-4" /> Durdur
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" /> Başlat
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(camp)}
                    className="w-11 min-h-[44px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Yeni Kampanya Sihirbazı Modalı */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[92dvh] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <h3 className="font-bold">Yeni Kampanya Oluştur</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 overflow-y-auto safe-bottom">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Kampanya Adı *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: 5 Yıkamaya 6. Yıkama %50 İndirimli"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Kampanya Kuralı
                </label>
                <select
                  value={campaignType}
                  onChange={(e) => setCampaignType(e.target.value as CampaignType)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white outline-none focus:border-sky-500"
                >
                  {(Object.keys(CAMPAIGN_TYPE_LABELS) as CampaignType[]).map((k) => (
                    <option key={k} value={k}>
                      {CAMPAIGN_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              {campaignType === 'LOYALTY_COUNT' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      Hedef Yıkama Sayısı
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={triggerWashCount}
                      onChange={(e) => setTriggerWashCount(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      İndirim Oranı (%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
              )}

              {campaignType === 'DISCOUNT_PERCENT' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    İndirim Yüzdesi (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                  />
                </div>
              )}

              {campaignType === 'DISCOUNT_FIXED' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Sabit İndirim Tutarı (TL)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                  />
                </div>
              )}

              {campaignType === 'FREE_ITEM' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Hediye Eklenecek Hizmet / Ürün
                  </label>
                  <select
                    required
                    value={freeItemId}
                    onChange={(e) => setFreeItemId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Seçiniz...</option>
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type === 'SERVICE' ? 'Hizmet' : 'Ürün'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Geçerli Olduğu Hizmetler / Ürünler (Boş bırakılırsa tümünde geçerli)
                </label>
                <div className="flex flex-wrap gap-2">
                  {catalog.map((item) => {
                    const selected = targetItemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleTargetItem(item.id)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Bitiş Tarihi (Opsiyonel)
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition"
              >
                {saving ? 'Oluşturuluyor...' : 'Kampanyayı Yayınla'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
