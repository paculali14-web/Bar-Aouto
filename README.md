# Barış Auto — Oto Yıkama Yönetim ve Takip Sistemi (PC + iOS PWA)

Yerel ağ (LAN) öncelikli, Windows PC ve iPhone/iPad (iOS Safari PWA) uyumlu, gerçek zamanlı (Socket.io) oto yıkama yönetim uygulaması.

## Hızlı Başlatma (Windows)

Proje klasöründeki **`oto-yikama-baslat.bat`** dosyasına çift tıklayın:
1. Sunucu `http://localhost:3000` ve yerel Wi-Fi IP adresiniz (`http://192.168.x.x:3000`) üzerinde başlar.
2. Terminalde iPhone/iPad için okutulabilir **QR Kod** görünür (aynı QR kod uygulama içindeki QR butonunda da vardır).
3. Varsayılan tarayıcı otomatik açılır.

## Varsayılan Giriş PIN Kodları

| Hesap | Rol | PIN |
|---|---|---|
| Barış Yönetici | Yönetici (Tüm yetkiler) | `1234` |
| Yıkama Personeli | Saha Personeli | `0000` |

> İlk girişten sonra **Personel** sekmesinden PIN kodlarını değiştirebilir, yeni personel ekleyip yetkilerini tek tek açıp kapatabilirsiniz.

## iPhone / iPad Kurulumu (PWA)

1. iPhone/iPad ile Windows PC'nin **aynı Wi-Fi ağına** bağlı olduğundan emin olun.
2. Terminaldeki veya uygulama içindeki QR kodu okutun (Safari ile açılır).
3. Safari alt menüsünden **Paylaş → Ana Ekrana Ekle** seçeneğine dokunun.

## Otomatik Yedekleme

SQLite veritabanı (`prisma/dev.db`) her başlatmada, 6 saatte bir ve sunucu kapatılırken otomatik olarak `backups/backup-YYYY-MM-DD.db` dosyasına yedeklenir.
