import { useState, useEffect } from 'react';
import { Car, Delete, ShieldCheck } from 'lucide-react';
import { apiFetch, setToken } from '../api';
import type { UserProfile } from '../types';

interface Props {
  onLogin: (user: UserProfile) => void;
}

export function PinLogin({ onLogin }: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitPin = async (code: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ pinCode: code }),
      });
      setToken(res.token);
      onLogin(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş başarısız.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (loading || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="min-h-dvh bg-slate-950 text-white flex flex-col items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center shadow-lg shadow-sky-500/20 mb-3">
            <Car className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Barış Auto</h1>
          <p className="text-sm text-slate-400 mt-1">Personel 4 Haneli PIN Girişi</p>
        </div>

        {/* PIN Noktaları */}
        <div className="flex justify-center gap-4 mb-5">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-150 ${
                idx < pin.length
                  ? 'bg-sky-400 scale-110 shadow-[0_0_12px_rgba(56,189,248,0.8)]'
                  : 'bg-slate-700'
              }`}
            />
          ))}
        </div>

        {error ? (
          <div className="mb-4 text-center text-sm text-rose-400 bg-rose-950/60 border border-rose-800/60 rounded-xl py-2 px-3">
            {error}
          </div>
        ) : (
          <div className="mb-4 h-9 flex items-center justify-center text-xs text-slate-500">
            {loading ? 'Doğrulanıyor...' : 'Giriş yapmak için PIN kodunuzu tuşlayın'}
          </div>
        )}

        {/* Sayısal Tuş Takımı */}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 active:bg-sky-600 text-2xl font-semibold transition flex items-center justify-center select-none"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={loading}
            onClick={() => setPin('')}
            className="h-16 rounded-2xl bg-slate-800/50 hover:bg-slate-800 active:scale-95 text-sm font-medium text-slate-400 transition flex items-center justify-center select-none"
          >
            Temizle
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 active:bg-sky-600 text-2xl font-semibold transition flex items-center justify-center select-none"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleBackspace}
            aria-label="Sil"
            className="h-16 rounded-2xl bg-slate-800/50 hover:bg-slate-800 active:scale-95 text-slate-300 transition flex items-center justify-center select-none"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-sky-500" />
          <span>Yerel Ağ (LAN) Güvenli Oturum</span>
        </div>
      </div>
    </div>
  );
}
