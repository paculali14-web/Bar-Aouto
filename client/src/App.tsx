import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Car,
  LayoutGrid,
  LogOut,
  QrCode,
  Sparkles,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import type { Campaign, CatalogItem, UserProfile, WorkOrder } from './types';
import { PinLogin } from './components/PinLogin';
import { OperationsBoard } from './components/OperationsBoard';
import { CatalogManager } from './components/CatalogManager';
import { CampaignManager } from './components/CampaignManager';
import { CashRegister } from './components/CashRegister';
import { StaffManager } from './components/StaffManager';
import { NetworkQrModal } from './components/NetworkQrModal';

type TabKey = 'operations' | 'catalog' | 'campaigns' | 'cash' | 'staff';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('operations');
  const [connected, setConnected] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [cashSignal, setCashSignal] = useState(0);

  // Mevcut oturumu kontrol et
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    apiFetch<{ user: UserProfile }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setAuthChecking(false));
  }, []);

  const loadOrders = useCallback(async () => {
    if (!getToken()) return;
    try {
      const list = await apiFetch<WorkOrder[]>('/api/work-orders?scope=active');
      setOrders(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!getToken()) return;
    try {
      const list = await apiFetch<CatalogItem[]>('/api/catalog');
      setCatalog(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadCampaigns = useCallback(async () => {
    if (!getToken()) return;
    try {
      const list = await apiFetch<Campaign[]>('/api/campaigns');
      setCampaigns(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadAll = useCallback(() => {
    void loadOrders();
    void loadCatalog();
    void loadCampaigns();
  }, [loadOrders, loadCatalog, loadCampaigns]);

  useEffect(() => {
    if (!user) return;
    loadAll();
  }, [user, loadAll]);

  // Socket.io gerçek zamanlı senkronizasyon (PC <-> iPhone/iPad)
  useEffect(() => {
    if (!user) return;
    const socket = io({ transports: ['websocket', 'polling'] });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('workorder:updated', () => {
      void loadOrders();
    });
    socket.on('catalog:updated', () => {
      void loadCatalog();
    });
    socket.on('campaign:updated', () => {
      void loadCampaigns();
    });
    socket.on('cash:updated', () => {
      setCashSignal((n) => n + 1);
    });
    socket.on('user:updated', () => {
      apiFetch<{ user: UserProfile }>('/api/auth/me')
        .then((res) => setUser(res.user))
        .catch(() => {
          setToken(null);
          setUser(null);
        });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, loadOrders, loadCatalog, loadCampaigns]);

  const navItems = useMemo(() => {
    if (!user) return [];
    const items: { key: TabKey; label: string; icon: typeof LayoutGrid }[] = [
      { key: 'operations', label: 'Saha', icon: LayoutGrid },
    ];
    if (user.canManageServices) {
      items.push({ key: 'catalog', label: 'Hizmetler', icon: Wrench });
    }
    if (user.canManageCampaigns) {
      items.push({ key: 'campaigns', label: 'Kampanya', icon: Sparkles });
    }
    if (user.canViewReports || user.canManageExpenses) {
      items.push({ key: 'cash', label: 'Kasa', icon: Wallet });
    }
    if (user.canManageUsers) {
      items.push({ key: 'staff', label: 'Personel', icon: Users });
    }
    return items;
  }, [user]);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((n) => n.key === activeTab)) {
      setActiveTab(navItems[0].key);
    }
  }, [navItems, activeTab]);

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveTab('operations');
  };

  if (authChecking) {
    return (
      <div className="min-h-dvh bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center space-y-2">
          <Car className="w-10 h-10 text-sky-400 mx-auto animate-pulse" />
          <div className="text-sm text-slate-400">Barış Auto yükleniyor...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <PinLogin onLogin={setUser} />;
  }

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col md:flex-row">
      {/* Masaüstü Sol Menü (PC) */}
      <aside className="hidden md:flex md:flex-col md:w-64 bg-slate-900 text-white shrink-0 sticky top-0 h-dvh">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Car className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg leading-tight tracking-tight">Barış Auto</h1>
            <p className="text-xs text-slate-400">Oto Yıkama Yönetimi</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full min-h-[48px] px-4 rounded-2xl font-semibold text-sm flex items-center gap-3 transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <button
            type="button"
            onClick={() => setShowQr(true)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <QrCode className="w-4 h-4" />
            iPhone / QR Bağlantısı
          </button>

          <div className="flex items-center justify-between gap-2 bg-slate-800/60 rounded-2xl p-3">
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{user.name}</div>
              <div className="text-xs text-slate-400 truncate">{user.roleLabel}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Çıkış Yap"
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Ana İçerik Alanı */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobil / Üst Bar */}
        <header className="sticky top-0 z-30 bg-slate-900 md:bg-white text-white md:text-slate-900 border-b border-slate-800 md:border-slate-200 px-4 py-3 flex items-center justify-between gap-3 safe-top">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-extrabold text-base leading-none">Barış Auto</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{user.name}</div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-sm font-semibold text-slate-600">
            <span>
              {navItems.find((n) => n.key === activeTab)?.label || 'Saha Operasyonu'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-full ${
                connected
                  ? 'bg-emerald-500/15 text-emerald-400 md:text-emerald-700'
                  : 'bg-amber-500/15 text-amber-400 md:text-amber-700'
              }`}
            >
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{connected ? 'Canlı Senkron' : 'Bağlanıyor'}</span>
            </span>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              aria-label="QR Bağlantısı"
              className="md:hidden w-10 h-10 rounded-xl bg-slate-800 text-sky-400 flex items-center justify-center"
            >
              <QrCode className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Çıkış"
              className="md:hidden w-10 h-10 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Sayfa Gövdesi */}
        <main className="flex-1 p-4 md:p-6 pb-24 md:pb-6 max-w-7xl w-full mx-auto">
          {activeTab === 'operations' && (
            <OperationsBoard
              user={user}
              orders={orders}
              catalog={catalog}
              onRefresh={loadOrders}
            />
          )}
          {activeTab === 'catalog' && user.canManageServices && (
            <CatalogManager catalog={catalog} onRefresh={loadCatalog} />
          )}
          {activeTab === 'campaigns' && user.canManageCampaigns && (
            <CampaignManager
              campaigns={campaigns}
              catalog={catalog}
              onRefresh={loadCampaigns}
            />
          )}
          {activeTab === 'cash' && (user.canViewReports || user.canManageExpenses) && (
            <CashRegister user={user} refreshSignal={cashSignal} />
          )}
          {activeTab === 'staff' && user.canManageUsers && <StaffManager />}
        </main>
      </div>

      {/* Mobil / iOS Alt Navigasyon Çubuğu */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pt-1.5 safe-bottom">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, navItems.length)}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`min-h-[50px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                  active ? 'text-sky-600 bg-sky-50' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showQr && (
        <NetworkQrModal
          canBackup={user.canViewReports || user.canManageUsers}
          onClose={() => setShowQr(false)}
        />
      )}
    </div>
  );
}

export default App;
