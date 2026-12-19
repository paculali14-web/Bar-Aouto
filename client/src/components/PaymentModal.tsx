import { useState } from 'react';
import { Banknote, Building2, CreditCard, FileClock, X } from 'lucide-react';
import { apiFetch, formatTL } from '../api';
import type { PaymentMethod, WorkOrder } from '../types';

interface Props {
  order: WorkOrder;
  onClose: () => void;
  onPaid: () => void;
}

const METHODS: { key: PaymentMethod; label: string; icon: typeof Banknote; color: string }[] = [
  { key: 'CASH', label: 'Nakit', icon: Banknote, color: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
  { key: 'CREDIT_CARD', label: 'Kredi Kartı (POS)', icon: CreditCard, color: 'border-sky-500 bg-sky-50 text-sky-800' },
  { key: 'IBAN', label: 'IBAN / Havale', icon: Building2, color: 'border-indigo-500 bg-indigo-50 text-indigo-800' },
  { key: 'ON_ACCOUNT', label: 'Veresiye / Cari', icon: FileClock, color: 'border-amber-500 bg-amber-50 text-amber-800' },
];

export function PaymentModal({ order, onClose, onPaid }: Props) {
  const [selected, setSelected] = useState<PaymentMethod>('CASH');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setLoading(true);
    setError('');
    try {
      await apiFetch(`/api/work-orders/${order.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ paymentMethod: selected }),
      });
      onPaid();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ödeme kaydedilemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
          <div>
            <h2 className="font-bold text-base">Ödeme Al & Teslim Et</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {order.vehicle.plate} • Sıra #{order.orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 safe-bottom">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {/* Adisyon Özeti */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5 text-sm">
            {order.items.map((line) => (
              <div key={line.id} className="flex justify-between text-slate-700">
                <span>
                  {line.catalogItem.name}
                  {line.quantity > 1 && ` x${line.quantity}`}
                  {line.isFreeGift && (
                    <span className="ml-1.5 text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-semibold">
                      Hediye
                    </span>
                  )}
                </span>
                <span className="font-semibold">
                  {line.isFreeGift ? '0 TL' : formatTL(line.unitPrice * line.quantity)}
                </span>
              </div>
            ))}
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium pt-1 border-t border-slate-200">
                <span>Kampanya İndirimi</span>
                <span>-{formatTL(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>Tahsil Edilecek</span>
              <span>{formatTL(order.totalAmount)}</span>
            </div>
          </div>

          {/* Ödeme Yöntemi */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Ödeme Yöntemi Seçin
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {METHODS.map((m) => {
                const Icon = m.icon;
                const active = selected === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSelected(m.key)}
                    className={`min-h-[56px] p-3 rounded-2xl border-2 flex items-center gap-2.5 font-semibold text-sm transition active:scale-95 ${
                      active ? m.color : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-left leading-tight">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className="w-full min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
          >
            {loading ? 'İşleniyor...' : `${formatTL(order.totalAmount)} Tahsil Et & Teslim Et`}
          </button>
        </div>
      </div>
    </div>
  );
}
