import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, Shield, UserCheck, X } from 'lucide-react';
import { apiFetch } from '../api';
import type { UserProfile } from '../types';

const PERMISSION_FIELDS: { key: keyof UserProfile; label: string }[] = [
  { key: 'canManageVehicles', label: 'Araç Girişi & Durum Güncelleme' },
  { key: 'canTakePayments', label: 'Ödeme Alma & Adisyon Kapatma' },
  { key: 'canManageServices', label: 'Hizmet / Ürün & Fiyat Yönetimi' },
  { key: 'canManageCampaigns', label: 'Kampanya Tanımlama / Düzenleme' },
  { key: 'canViewReports', label: 'Günlük Ciro & Kasa Raporları' },
  { key: 'canManageExpenses', label: 'Günlük Kasa Gideri Girme' },
  { key: 'canManageUsers', label: 'Personel & Yetki Yönetimi' },
];

export function StaffManager() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [roleLabel, setRoleLabel] = useState('Yıkama Personeli');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const list = await apiFetch<UserProfile[]>('/api/users');
      setUsers(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const toggleField = async (user: UserProfile, field: keyof UserProfile) => {
    try {
      await apiFetch(`/api/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !user[field] }),
      });
      void loadUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Yetki güncellenemedi.');
    }
  };

  const changePin = async (user: UserProfile) => {
    const newPin = prompt(`${user.name} için yeni 4 haneli PIN kodunu girin:`, user.pinCode || '');
    if (!newPin) return;
    if (!/^\d{4}$/.test(newPin)) {
      alert('PIN kodu 4 haneli rakam olmalıdır.');
      return;
    }
    try {
      await apiFetch(`/api/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ pinCode: newPin }),
      });
      void loadUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'PIN güncellenemedi.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^\d{4}$/.test(pinCode)) {
      alert('Personel adı ve 4 haneli PIN zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          roleLabel: roleLabel.trim() || 'Personel',
          pinCode,
          canManageVehicles: true,
        }),
      });
      setShowModal(false);
      setName('');
      setPinCode('');
      void loadUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Personel eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Personel & Yetki Yönetimi</h2>
          <p className="text-sm text-slate-500">
            Her personel için 4 haneli PIN belirleyin ve ekran yetkilerini tek dokunuşla açıp kapatın.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Yeni Personel
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {users.map((u) => (
          <div
            key={u.id}
            className={`bg-white rounded-2xl border p-4 space-y-4 ${
              u.isActive ? 'border-slate-200' : 'border-slate-200 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white font-bold flex items-center justify-center">
                  {u.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-slate-900">{u.name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-sky-600" />
                    {u.roleLabel}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changePin(u)}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-mono font-bold text-slate-800 flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  PIN: {u.pinCode || '••••'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleField(u, 'isActive')}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold ${
                    u.isActive
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {u.isActive ? 'Aktif' : 'Pasif'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PERMISSION_FIELDS.map((pf) => {
                const enabled = Boolean(u[pf.key]);
                return (
                  <button
                    key={pf.key}
                    type="button"
                    onClick={() => toggleField(u, pf.key)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                      enabled
                        ? 'bg-sky-50 border-sky-300 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight">{pf.label}</span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition shrink-0 flex items-center ${
                        enabled ? 'bg-sky-600 justify-end' : 'bg-slate-300 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-sky-400" />
                <h3 className="font-bold">Yeni Personel Ekle</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 safe-bottom">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Personel Adı *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: Mehmet Demir"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Görev / Ünvan
                </label>
                <input
                  type="text"
                  value={roleLabel}
                  onChange={(e) => setRoleLabel(e.target.value)}
                  placeholder="Örn: Kasiyer, Yıkama Personeli"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  4 Haneli Giriş PIN Kodu *
                </label>
                <input
                  type="tel"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Örn: 2580"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 font-mono text-lg tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold"
              >
                {saving ? 'Ekleniyor...' : 'Personeli Kaydet'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
