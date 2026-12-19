import type { CatalogItem, VehicleType } from './types';

const TOKEN_KEY = 'baris_auto_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  if (res.status === 401) {
    setToken(null);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `İstek başarısız (${res.status})`);
  }
  return data as T;
}

export function formatTL(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function getPriceForVehicle(item: CatalogItem, vehicleType: VehicleType): number {
  const map = item.pricesByVehicleType || {};
  if (typeof map[vehicleType] === 'number') return map[vehicleType];
  if (typeof map.DEFAULT === 'number') return map.DEFAULT;
  if (typeof map.SEDAN === 'number') return map.SEDAN;
  const first = Object.values(map)[0];
  return typeof first === 'number' ? first : 0;
}

export function formatWhatsAppUrl(phone: string, plate: string, customerName?: string | null): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '9' + digits;
  else if (digits.length === 10 && digits.startsWith('5')) digits = '90' + digits;
  const greeting = customerName ? `Merhaba ${customerName}, ` : 'Merhaba, ';
  const text = `${greeting}Barış Auto'da bulunan ${plate} plakalı aracınızın işlemi tamamlanmıştır. Aracınızı teslim alabilirsiniz. İyi günler dileriz!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function getElapsedText(createdAt: string): string {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} dk`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs} sa ${rem} dk`;
}

export function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
