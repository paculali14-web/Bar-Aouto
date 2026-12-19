import { useEffect, useState } from 'react';
import { HardDriveDownload, Smartphone, Wifi, X, Check } from 'lucide-react';
import { apiFetch } from '../api';
import type { NetworkInfo } from '../types';

interface Props {
  canBackup: boolean;
  onClose: () => void;
}

export function NetworkQrModal({ canBackup, onClose }: Props) {
  const [info, setInfo] = useState<NetworkInfo | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => {
    apiFetch<NetworkInfo>('/api/system/network-info').then(setInfo).catch(console.error);
  }, []);

  const handleBackup = async () => {
    setBackingUp(true);
    setBackupMsg('');
    try {
      const res = await apiFetch<{ ok: boolean; file: string }>('/api/system/backup', {
        method: 'POST',
      });
      setBackupMsg(`Yedek alındı: ${res.file}`);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Yedek alınamadı');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-sky-400" />
            <h2 className="font-semibold text-base">iPhone / iPad Bağlantısı & Yedek</h2>
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 rounded-xl hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!info ? (
            <div className="text-center py-8 text-slate-500">Ağ bilgisi yükleniyor...</div>
          ) : (
            <>
              <div className="flex flex-col items-center bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <img
                  src={info.qrDataUrl}
                  alt="Barış Auto LAN QR"
                  className="w-52 h-52 rounded-xl border border-slate-200 bg-white p-2"
                />
                <p className="mt-3 font-mono text-base font-bold text-slate-900 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  {info.lanUrl}
                </p>
                <p className="text-xs text-slate-500 mt-2 text-center">
                  Aynı Wi-Fi ağındaki iPhone/iPad kamerasıyla QR kodu okutun.
                </p>
              </div>

              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3.5 flex gap-3 text-xs text-sky-900">
                <Smartphone className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">iOS Uygulama Gibi Kullanım (PWA)</p>
                  <p className="mt-0.5 text-sky-800">
                    Safari&apos;de açtıktan sonra <strong>Paylaş → Ana Ekrana Ekle</strong> seçeneğine
                    dokunun. Barış Auto tam ekran uygulama olarak açılacaktır.
                  </p>
                </div>
              </div>

              {canBackup && (
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">Otomatik SQLite Yedek</div>
                      <div>Son yedek: {info.latestBackup || 'Henüz yok'}</div>
                      {backupMsg && (
                        <div className="text-emerald-600 font-medium mt-0.5 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> {backupMsg}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={handleBackup}
                      disabled={backingUp}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-95 flex items-center gap-2 shrink-0"
                    >
                      <HardDriveDownload className="w-4 h-4" />
                      {backingUp ? 'Alınıyor...' : 'Şimdi Yedekle'}
                    </button>
                  </div>
                  {(window as unknown as { barisDesktop?: { openBackupsFolder: () => void } }).barisDesktop && (
                    <button
                      type="button"
                      onClick={() =>
                        (window as unknown as { barisDesktop?: { openBackupsFolder: () => void } }).barisDesktop?.openBackupsFolder()
                      }
                      className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                    >
                      Yedek Klasörünü Windows Gezgini&apos;nde Aç
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
