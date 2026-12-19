@echo off
chcp 65001 >nul
title Barış Auto — Oto Yıkama Yönetim Sistemi
cd /d "%~dp0"

echo ======================================================
echo   BARIŞ AUTO — OTO YIKAMA YÖNETİM SİSTEMİ BAŞLATILIYOR
echo ======================================================
echo.

if not exist "node_modules" (
  echo [1/4] Sunucu paketleri yükleniyor...
  call npm install
)

if not exist "client\node_modules" (
  echo [2/4] Arayüz paketleri yükleniyor...
  call npm --prefix client install
)

if not exist "prisma\dev.db" (
  echo [3/4] Veritabanı ve başlangıç verileri oluşturuluyor...
  call npm run db:setup
)

if not exist "dist\server\index.js" (
  echo [4/4] Uygulama derleniyor...
  call npm run build
)

echo Tarayıcı açılıyor: http://localhost:3000
start "" http://localhost:3000

echo Sunucu başlatılıyor (kapatmak için pencereyi kapatın veya Ctrl+C)...
echo.
node dist\server\index.js
pause
