import fs from 'fs';
import os from 'os';
import path from 'path';

export function normalizePlate(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  // Standart Türk plaka biçimi: 34 ABC 1234
  const trMatch = cleaned.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
  if (trMatch) {
    return `${trMatch[1]} ${trMatch[2]} ${trMatch[3]}`;
  }
  return cleaned;
}

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLanIpAddress(): string {
  const interfaces = os.networkInterfaces();
  const candidates: string[] = [];

  for (const name of Object.keys(interfaces)) {
    const netList = interfaces[name];
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        // Öncelik: 192.168.x.x veya 10.x.x.x yerel ağ adresleri
        if (net.address.startsWith('192.168.') || net.address.startsWith('10.')) {
          candidates.unshift(net.address);
        } else {
          candidates.push(net.address);
        }
      }
    }
  }

  return candidates[0] || '127.0.0.1';
}

export function backupDatabase(dbPath: string, backupsDir: string): string | null {
  try {
    if (!fs.existsSync(dbPath)) {
      return null;
    }
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    const today = getLocalDateString();
    const targetPath = path.join(backupsDir, `backup-${today}.db`);
    fs.copyFileSync(dbPath, targetPath);
    return targetPath;
  } catch (err) {
    console.error('Otomatik veritabanı yedekleme hatası:', err);
    return null;
  }
}

export function getItemPrice(pricesJson: string, vehicleType: string): number {
  try {
    const map = JSON.parse(pricesJson) as Record<string, number>;
    if (typeof map[vehicleType] === 'number') return map[vehicleType];
    if (typeof map.DEFAULT === 'number') return map.DEFAULT;
    if (typeof map.SEDAN === 'number') return map.SEDAN;
    const firstVal = Object.values(map)[0];
    return typeof firstVal === 'number' ? firstVal : 0;
  } catch {
    return 0;
  }
}
