import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiFetch, formatTL, getTodayStr, getToken } from '../api';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  type CashSummary,
  type CashTransaction,
  type PaymentMethod,
  type UserProfile,
} from '../types';

interface Props {
  user: UserProfile;
  refreshSignal: number;
}

export function CashRegister({ user, refreshSignal }: Props) {
  const [date, setDate] = useState(getTodayStr());
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [summary, setSummary] = useState<CashSummary | null>(null);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Hızlı Gider Formu
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        date: string;
        summary: CashSummary;
        transactions: CashTransaction[];
      }>(`/api/cash?date=${encodeURIComponent(date)}&type=${typeFilter}`);
      setSummary(res.summary);
      setTransactions(res.transactions);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [date, typeFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshSignal]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/cash/expense', {
        method: 'POST',
        body: JSON.stringify({
          category,
          amount: Number(amount),
          paymentMethod,
          description,
        }),
      });
      setAmount('');
      setDescription('');
      void loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gider eklenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTx = async (id: string) => {
    if (!confirm('Bu gider kaydı silinsin mi?')) return;
    try {
      await apiFetch(`/api/cash/${id}`, { method: 'DELETE' });
      void loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Silinemedi.');
    }
  };

  const handleExportCsv = () => {
    const token = getToken();
    const url = `/api/cash/export.csv?date=${encodeURIComponent(date)}&token=${encodeURIComponent(
      token || ''
    )}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-5">
      {/* Başlık + Tarih + CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Günlük Kasa & Hareketler</h2>
          <p className="text-sm text-slate-500">
            Ciro dağılımı, gider girişi ve günlük kasa mutabakatı.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 font-medium"
          />
          {user.canViewReports && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Excel / CSV
            </button>
          )}
        </div>
      </div>

      {/* Özet Kartlar */}
      {summary && user.canViewReports && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="bg-slate-900 text-white rounded-2xl p-4">
            <div className="text-xs text-slate-400">Toplam Ciro</div>
            <div className="text-xl font-extrabold mt-1">{formatTL(summary.totalRevenue)}</div>
            <div className="text-[11px] text-sky-400 mt-1">{summary.deliveredCount} araç teslim</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Nakit Kasa</div>
            <div className="text-xl font-extrabold text-emerald-700 mt-1">
              {formatTL(summary.cashTotal)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Kredi Kartı (POS)</div>
            <div className="text-xl font-extrabold text-sky-700 mt-1">
              {formatTL(summary.cardTotal)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">IBAN / Havale</div>
            <div className="text-xl font-extrabold text-indigo-700 mt-1">
              {formatTL(summary.ibanTotal)}
            </div>
          </div>
          <div className="bg-white border border-rose-200 rounded-2xl p-4">
            <div className="text-xs text-rose-500">Toplam Gider</div>
            <div className="text-xl font-extrabold text-rose-600 mt-1">
              -{formatTL(summary.totalExpense)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4">
            <div className="text-xs text-emerald-700 font-semibold">Net Kasa</div>
            <div className="text-xl font-extrabold text-emerald-900 mt-1">
              {formatTL(summary.netCash)}
            </div>
          </div>
        </div>
      )}

      {/* Hızlı Gider Ekleme Formu */}
      {user.canManageExpenses && (
        <form
          onSubmit={handleAddExpense}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <Plus className="w-4 h-4 text-rose-600" /> Hızlı Gider Ekle
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Tutar (TL)"
              className="min-h-[44px] px-3 rounded-xl border border-slate-300"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white"
            >
              <option value="CASH">Nakit Kasadan</option>
              <option value="CREDIT_CARD">Kredi Kartı</option>
              <option value="IBAN">IBAN / Havale</option>
            </select>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Açıklama (opsiyonel)"
              className="min-h-[44px] px-3 rounded-xl border border-slate-300"
            />
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition"
            >
              {submitting ? 'Ekleniyor...' : 'Gider Kaydet'}
            </button>
          </div>
        </form>
      )}

      {/* Hareket Listesi */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800">Kasa Hareketleri</h3>
          <div className="flex gap-1.5">
            {(['ALL', 'INCOME', 'EXPENSE'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition ${
                  typeFilter === t
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t === 'ALL' ? 'Tümü' : t === 'INCOME' ? 'Gelirler' : 'Giderler'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400">Yükleniyor...</div>
        ) : transactions.length === 0 ? (
          <div className="p-8 text-center text-slate-400">Seçili tarihte kasa hareketi yok.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'INCOME';
              return (
                <div
                  key={tx.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {isIncome ? (
                      <ArrowUpCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <ArrowDownCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>{tx.category}</span>
                        <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                        </span>
                      </div>
                      {tx.description && (
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {tx.description}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(tx.createdAt).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • {tx.createdBy.name}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-extrabold text-sm sm:text-base ${
                        isIncome ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatTL(tx.amount)}
                    </span>
                    {!isIncome && !tx.workOrderId && user.canManageExpenses && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(tx.id)}
                        className="w-9 h-9 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
