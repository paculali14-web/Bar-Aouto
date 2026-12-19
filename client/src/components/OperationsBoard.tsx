import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Droplets,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Wallet,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatTL, formatWhatsAppUrl, getElapsedText } from '../api';
import {
  VEHICLE_TYPE_LABELS,
  type CatalogItem,
  type UserProfile,
  type WorkOrder,
  type WorkOrderStatus,
} from '../types';
import { NewWorkOrderModal } from './NewWorkOrderModal';
import { PaymentModal } from './PaymentModal';

interface Props {
  user: UserProfile;
  orders: WorkOrder[];
  catalog: CatalogItem[];
  onRefresh: () => void;
}

const COLUMNS: {
  status: WorkOrderStatus;
  title: string;
  accent: string;
  badge: string;
  icon: typeof Clock;
}[] = [
  {
    status: 'WAITING',
    title: 'Bekliyor',
    accent: 'border-amber-400 bg-amber-50/50',
    badge: 'bg-amber-500 text-white',
    icon: Clock,
  },
  {
    status: 'WASHING',
    title: 'Yıkanıyor',
    accent: 'border-sky-400 bg-sky-50/50',
    badge: 'bg-sky-600 text-white',
    icon: Droplets,
  },
  {
    status: 'READY',
    title: 'Hazır',
    accent: 'border-emerald-400 bg-emerald-50/50',
    badge: 'bg-emerald-600 text-white',
    icon: CheckCircle2,
  },
];

export function OperationsBoard({ user, orders, catalog, onRefresh }: Props) {
  const [search, setSearch] = useState('');
  const [mobileTab, setMobileTab] = useState<WorkOrderStatus>('WAITING');
  const [showNewModal, setShowNewModal] = useState(false);
  const [payingOrder, setPayingOrder] = useState<WorkOrder | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Bekleme sürelerini her 30 saniyede bir canlı yenile
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.vehicle.plate.toUpperCase().includes(q) ||
        (o.vehicle.customerName || '').toUpperCase().includes(q) ||
        (o.vehicle.brandModel || '').toUpperCase().includes(q)
    );
  }, [orders, search]);

  const byStatus = useMemo(() => {
    return {
      WAITING: filtered.filter((o) => o.status === 'WAITING'),
      WASHING: filtered.filter((o) => o.status === 'WASHING'),
      READY: filtered.filter((o) => o.status === 'READY'),
    };
  }, [filtered]);

  const updateStatus = async (orderId: string, status: WorkOrderStatus) => {
    setBusyId(orderId);
    try {
      await apiFetch(`/api/work-orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Durum güncellenemedi.');
    } finally {
      setBusyId(null);
    }
  };

  const renderCard = (order: WorkOrder) => {
    const isBusy = busyId === order.id;
    return (
      <div
        key={order.id}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3 transition hover:shadow-md"
      >
        {/* Üst Satır: Plaka + Sıra + Süre */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-stretch rounded-lg border-2 border-slate-900 overflow-hidden bg-white shadow-2xs">
              <span className="bg-blue-700 text-white text-[10px] font-bold px-1.5 flex items-center">
                TR
              </span>
              <span className="px-2.5 py-0.5 font-mono font-extrabold text-base sm:text-lg tracking-wide text-slate-900">
                {order.vehicle.plate}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end text-xs">
            <span className="font-bold text-slate-500">#{order.orderNumber}</span>
            <span className="inline-flex items-center gap-1 text-slate-500 font-medium mt-0.5">
              <Clock className="w-3.5 h-3.5" />
              {getElapsedText(order.createdAt)}
            </span>
          </div>
        </div>

        {/* Araç Tipi & Müşteri & Sadakat Rozeti */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
            {VEHICLE_TYPE_LABELS[order.vehicle.vehicleType]}
          </span>
          {order.vehicle.brandModel && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
              {order.vehicle.brandModel}
            </span>
          )}
          {order.vehicle.customerName && (
            <span className="text-slate-500 font-medium">• {order.vehicle.customerName}</span>
          )}
          {order.appliedCampaign && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
              <Sparkles className="w-3 h-3" />
              {order.appliedCampaign.name}
            </span>
          )}
        </div>

        {/* Hizmetler / Ürünler */}
        <div className="bg-slate-50 rounded-xl p-2.5 space-y-1">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-xs sm:text-sm text-slate-700">
              <span className="font-medium">
                {item.catalogItem.name}
                {item.quantity > 1 && ` x${item.quantity}`}
                {item.isFreeGift && (
                  <span className="ml-1 text-[11px] text-emerald-700 font-bold">(Hediye)</span>
                )}
              </span>
              <span className="text-slate-500 font-semibold">
                {item.isFreeGift ? 'Ücretsiz' : formatTL(item.unitPrice * item.quantity)}
              </span>
            </div>
          ))}
          {order.notes && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1 mt-1.5">
              Not: {order.notes}
            </div>
          )}
        </div>

        {/* Tutar & Hızlı Aksiyonlar */}
        <div className="pt-1 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Toplam</span>
            <span className="text-lg font-extrabold text-slate-900">
              {formatTL(order.totalAmount)}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {order.status === 'WAITING' && user.canManageVehicles && (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => updateStatus(order.id, 'WASHING')}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition"
                >
                  <Droplets className="w-4 h-4" />
                  Yıkamaya Al
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    if (confirm(`${order.vehicle.plate} iş emri iptal edilsin mi?`)) {
                      void updateStatus(order.id, 'CANCELLED');
                    }
                  }}
                  title="İptal Et"
                  className="w-11 min-h-[44px] rounded-xl bg-slate-100 hover:bg-rose-100 hover:text-rose-600 text-slate-500 flex items-center justify-center transition"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </>
            )}

            {order.status === 'WASHING' && user.canManageVehicles && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => updateStatus(order.id, 'READY')}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                Hazır İşaretle
              </button>
            )}

            {order.status === 'READY' && (
              <>
                {order.vehicle.customerPhone && (
                  <a
                    href={formatWhatsAppUrl(
                      order.vehicle.customerPhone,
                      order.vehicle.plate,
                      order.vehicle.customerName
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-3.5 rounded-xl bg-green-600 hover:bg-green-700 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </a>
                )}
                {user.canTakePayments && (
                  <button
                    type="button"
                    onClick={() => setPayingOrder(order)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition"
                  >
                    <Wallet className="w-4 h-4" />
                    Ödeme Al & Teslim Et
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Üst Arama & Yeni Araç Çubuğu */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Plaka, müşteri veya marka ara..."
            className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 focus:border-sky-500 focus:ring-2 focus:ring-sky-100 outline-none shadow-2xs"
          />
        </div>
        {user.canManageVehicles && (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="min-h-[48px] px-5 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold text-base flex items-center justify-center gap-2 shadow-md shadow-sky-600/20 shrink-0 transition"
          >
            <Plus className="w-5 h-5" />
            Yeni Araç
          </button>
        )}
      </div>

      {/* Mobil / iOS Sekme Çubuğu */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        {COLUMNS.map((col) => {
          const count = byStatus[col.status as keyof typeof byStatus].length;
          const active = mobileTab === col.status;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileTab(col.status)}
              className={`min-h-[48px] rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 border transition ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <span>{col.title}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${
                  active ? 'bg-white/20 text-white' : col.badge
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3 Sütunlu Kanban (PC'de yan yana, mobilde aktif sekme) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col) => {
          const Icon = col.icon;
          const list = byStatus[col.status as keyof typeof byStatus];
          const hiddenOnMobile = mobileTab !== col.status ? 'hidden lg:block' : 'block';
          return (
            <section
              key={col.status}
              className={`${hiddenOnMobile} rounded-3xl border-t-4 ${col.accent} border-x border-b border-slate-200/80 p-3.5 min-h-[300px]`}
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Icon className="w-5 h-5" />
                  <h2>{col.title}</h2>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${col.badge}`}>
                  {list.length} araç
                </span>
              </div>

              {list.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-400 bg-white/60 rounded-2xl border border-dashed border-slate-200">
                  Bu aşamada araç yok
                </div>
              ) : (
                <div className="space-y-3">{list.map(renderCard)}</div>
              )}
            </section>
          );
        })}
      </div>

      {showNewModal && (
        <NewWorkOrderModal
          catalog={catalog}
          onClose={() => setShowNewModal(false)}
          onCreated={onRefresh}
        />
      )}

      {payingOrder && (
        <PaymentModal
          order={payingOrder}
          onClose={() => setPayingOrder(null)}
          onPaid={onRefresh}
        />
      )}
    </div>
  );
}
