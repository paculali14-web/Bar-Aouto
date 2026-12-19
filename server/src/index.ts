import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import QRCode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import { prisma } from './prisma';
import { requireAuth, requirePermission, signToken } from './auth';
import {
  backupDatabase,
  getItemPrice,
  getLanIpAddress,
  getLocalDateString,
  normalizePlate,
} from './utils';
import { evaluateCampaigns, type CartItemInput } from './campaigns';

const DEFAULT_PORT = Number(process.env.PORT || 3000);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

let activePort = DEFAULT_PORT;
let activeDbPath = process.env.BARIS_DB_PATH || path.join(PROJECT_ROOT, 'prisma', 'dev.db');
let activeBackupsDir = process.env.BARIS_BACKUPS_DIR || path.join(PROJECT_ROOT, 'backups');
let activeClientDistDir = process.env.BARIS_CLIENT_DIST || path.join(PROJECT_ROOT, 'client', 'dist');

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Gerçek zamanlı bildirim yardımcısı
function emitSync(event: string, payload?: unknown) {
  io.emit(event, payload ?? { ts: Date.now() });
}

io.on('connection', (socket) => {
  socket.emit('connected', { brand: 'Barış Auto', ts: Date.now() });
});

// ==================== SİSTEM & AĞ BİLGİSİ ====================
app.get('/api/system/network-info', async (_req, res) => {
  try {
    const lanIp = getLanIpAddress();
    const lanUrl = `http://${lanIp}:${activePort}`;
    const qrDataUrl = await QRCode.toDataURL(lanUrl, { width: 280, margin: 2 });
    let latestBackup: string | null = null;
    if (fs.existsSync(activeBackupsDir)) {
      const files = fs
        .readdirSync(activeBackupsDir)
        .filter((f) => f.endsWith('.db'))
        .sort()
        .reverse();
      latestBackup = files[0] ?? null;
    }
    res.json({
      brand: 'Barış Auto',
      port: activePort,
      localUrl: `http://localhost:${activePort}`,
      lanIp,
      lanUrl,
      qrDataUrl,
      latestBackup,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ağ bilgisi alınamadı.' });
  }
});

app.post('/api/system/backup', requireAuth, requirePermission('canViewReports', 'canManageUsers'), (_req, res) => {
  const file = backupDatabase(activeDbPath, activeBackupsDir);
  if (!file) {
    res.status(500).json({ error: 'Yedekleme oluşturulamadı.' });
    return;
  }
  res.json({ ok: true, file: path.basename(file) });
});

// ==================== KİMLİK DOĞRULAMA ====================
app.post('/api/auth/login', async (req, res) => {
  try {
    const pinCode = String(req.body?.pinCode || '').trim();
    if (!/^\d{4}$/.test(pinCode)) {
      res.status(400).json({ error: 'PIN kodu 4 haneli rakam olmalıdır.' });
      return;
    }
    const user = await prisma.user.findUnique({ where: { pinCode } });
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Hatalı PIN kodu veya pasif kullanıcı.' });
      return;
    }
    const token = signToken(user.id);
    const { pinCode: _hidden, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Giriş sırasında hata oluştu.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ==================== PERSONEL & YETKİ YÖNETİMİ ====================
app.get('/api/users', requireAuth, requirePermission('canManageUsers', 'canManageVehicles'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    const includePin = Boolean(req.user?.canManageUsers);
    res.json(
      users.map((u) => {
        if (includePin) return u;
        const { pinCode: _p, ...rest } = u;
        return rest;
      })
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Personel listesi alınamadı.' });
  }
});

app.post('/api/users', requireAuth, requirePermission('canManageUsers'), async (req, res) => {
  try {
    const {
      name,
      pinCode,
      roleLabel,
      isActive = true,
      canManageVehicles = true,
      canTakePayments = false,
      canManageServices = false,
      canManageCampaigns = false,
      canViewReports = false,
      canManageExpenses = false,
      canManageUsers = false,
    } = req.body;

    if (!name || !/^\d{4}$/.test(String(pinCode || ''))) {
      res.status(400).json({ error: 'Personel adı ve 4 haneli PIN zorunludur.' });
      return;
    }

    const exists = await prisma.user.findUnique({ where: { pinCode: String(pinCode) } });
    if (exists) {
      res.status(409).json({ error: 'Bu PIN kodu başka bir personel tarafından kullanılıyor.' });
      return;
    }

    const created = await prisma.user.create({
      data: {
        name: String(name).trim(),
        pinCode: String(pinCode),
        roleLabel: String(roleLabel || 'Personel').trim(),
        isActive: Boolean(isActive),
        canManageVehicles: Boolean(canManageVehicles),
        canTakePayments: Boolean(canTakePayments),
        canManageServices: Boolean(canManageServices),
        canManageCampaigns: Boolean(canManageCampaigns),
        canViewReports: Boolean(canViewReports),
        canManageExpenses: Boolean(canManageExpenses),
        canManageUsers: Boolean(canManageUsers),
      },
    });
    emitSync('user:updated');
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Personel eklenemedi.' });
  }
});

app.put('/api/users/:id', requireAuth, requirePermission('canManageUsers'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const {
      name,
      pinCode,
      roleLabel,
      isActive,
      canManageVehicles,
      canTakePayments,
      canManageServices,
      canManageCampaigns,
      canViewReports,
      canManageExpenses,
      canManageUsers,
    } = req.body;

    if (pinCode !== undefined && !/^\d{4}$/.test(String(pinCode))) {
      res.status(400).json({ error: 'PIN kodu 4 haneli rakam olmalıdır.' });
      return;
    }

    if (pinCode) {
      const conflict = await prisma.user.findFirst({
        where: { pinCode: String(pinCode), NOT: { id } },
      });
      if (conflict) {
        res.status(409).json({ error: 'Bu PIN kodu başka bir personele ait.' });
        return;
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(pinCode !== undefined && { pinCode: String(pinCode) }),
        ...(roleLabel !== undefined && { roleLabel: String(roleLabel).trim() }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(canManageVehicles !== undefined && { canManageVehicles: Boolean(canManageVehicles) }),
        ...(canTakePayments !== undefined && { canTakePayments: Boolean(canTakePayments) }),
        ...(canManageServices !== undefined && { canManageServices: Boolean(canManageServices) }),
        ...(canManageCampaigns !== undefined && { canManageCampaigns: Boolean(canManageCampaigns) }),
        ...(canViewReports !== undefined && { canViewReports: Boolean(canViewReports) }),
        ...(canManageExpenses !== undefined && { canManageExpenses: Boolean(canManageExpenses) }),
        ...(canManageUsers !== undefined && { canManageUsers: Boolean(canManageUsers) }),
      },
    });
    emitSync('user:updated');
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Personel güncellenemedi.' });
  }
});

// ==================== ARAÇ & MÜŞTERİ ====================
app.get('/api/vehicles/by-plate/:plate', requireAuth, async (req, res) => {
  try {
    const plate = normalizePlate(String(req.params.plate || ''));
    if (!plate) {
      res.json(null);
      return;
    }
    const vehicle = await prisma.vehicle.findUnique({ where: { plate } });
    res.json(vehicle);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Araç sorgulanamadı.' });
  }
});

app.get('/api/vehicles', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toUpperCase();
    const vehicles = await prisma.vehicle.findMany({
      where: q
        ? {
            OR: [
              { plate: { contains: q } },
              { customerName: { contains: q } },
              { customerPhone: { contains: q } },
            ],
          }
        : undefined,
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
    res.json(vehicles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Araç listesi alınamadı.' });
  }
});

// ==================== HİZMET & ÜRÜN KATALOĞU ====================
app.get('/api/catalog', requireAuth, async (_req, res) => {
  try {
    const items = await prisma.catalogItem.findMany({
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    res.json(
      items.map((it) => ({
        ...it,
        pricesByVehicleType: JSON.parse(it.pricesByVehicleType || '{}'),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Katalog alınamadı.' });
  }
});

app.post('/api/catalog', requireAuth, requirePermission('canManageServices'), async (req, res) => {
  try {
    const { name, type, pricesByVehicleType, stockQuantity, isActive = true } = req.body;
    if (!name || !['SERVICE', 'PRODUCT'].includes(type)) {
      res.status(400).json({ error: 'Ad ve tür (SERVICE/PRODUCT) zorunludur.' });
      return;
    }
    const created = await prisma.catalogItem.create({
      data: {
        name: String(name).trim(),
        type,
        pricesByVehicleType: JSON.stringify(pricesByVehicleType || {}),
        stockQuantity: type === 'PRODUCT' ? Number(stockQuantity ?? 0) : null,
        isActive: Boolean(isActive),
      },
    });
    emitSync('catalog:updated');
    res.status(201).json({
      ...created,
      pricesByVehicleType: JSON.parse(created.pricesByVehicleType),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Katalog öğesi eklenemedi.' });
  }
});

app.put('/api/catalog/:id', requireAuth, requirePermission('canManageServices'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const { name, type, pricesByVehicleType, stockQuantity, isActive } = req.body;
    const updated = await prisma.catalogItem.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(type !== undefined && { type }),
        ...(pricesByVehicleType !== undefined && {
          pricesByVehicleType: JSON.stringify(pricesByVehicleType),
        }),
        ...(stockQuantity !== undefined && {
          stockQuantity: stockQuantity === null ? null : Number(stockQuantity),
        }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });
    emitSync('catalog:updated');
    res.json({
      ...updated,
      pricesByVehicleType: JSON.parse(updated.pricesByVehicleType),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Katalog öğesi güncellenemedi.' });
  }
});

// ==================== KAMPANYA MOTORU ====================
app.get('/api/campaigns', requireAuth, async (_req, res) => {
  try {
    const list = await prisma.campaign.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(
      list.map((c) => ({
        ...c,
        targetItemIds: JSON.parse(c.targetItemIds || '[]'),
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kampanyalar alınamadı.' });
  }
});

app.post('/api/campaigns', requireAuth, requirePermission('canManageCampaigns'), async (req, res) => {
  try {
    const {
      name,
      campaignType,
      triggerWashCount,
      discountValue = 0,
      targetItemIds = [],
      freeItemId = null,
      isActive = true,
      validUntil = null,
    } = req.body;

    if (!name || !['LOYALTY_COUNT', 'DISCOUNT_PERCENT', 'DISCOUNT_FIXED', 'FREE_ITEM'].includes(campaignType)) {
      res.status(400).json({ error: 'Kampanya adı ve geçerli kampanya türü zorunludur.' });
      return;
    }

    const created = await prisma.campaign.create({
      data: {
        name: String(name).trim(),
        campaignType,
        triggerWashCount: triggerWashCount ? Number(triggerWashCount) : null,
        discountValue: Number(discountValue || 0),
        targetItemIds: JSON.stringify(Array.isArray(targetItemIds) ? targetItemIds : []),
        freeItemId: freeItemId || null,
        isActive: Boolean(isActive),
        validUntil: validUntil ? new Date(validUntil) : null,
      },
    });
    emitSync('campaign:updated');
    res.status(201).json({
      ...created,
      targetItemIds: JSON.parse(created.targetItemIds),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kampanya oluşturulamadı.' });
  }
});

app.put('/api/campaigns/:id', requireAuth, requirePermission('canManageCampaigns'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const {
      name,
      campaignType,
      triggerWashCount,
      discountValue,
      targetItemIds,
      freeItemId,
      isActive,
      validUntil,
    } = req.body;

    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(campaignType !== undefined && { campaignType }),
        ...(triggerWashCount !== undefined && {
          triggerWashCount: triggerWashCount === null || triggerWashCount === '' ? null : Number(triggerWashCount),
        }),
        ...(discountValue !== undefined && { discountValue: Number(discountValue) }),
        ...(targetItemIds !== undefined && {
          targetItemIds: JSON.stringify(Array.isArray(targetItemIds) ? targetItemIds : []),
        }),
        ...(freeItemId !== undefined && { freeItemId: freeItemId || null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(validUntil !== undefined && {
          validUntil: validUntil ? new Date(validUntil) : null,
        }),
      },
    });
    emitSync('campaign:updated');
    res.json({
      ...updated,
      targetItemIds: JSON.parse(updated.targetItemIds),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kampanya güncellenemedi.' });
  }
});

app.delete('/api/campaigns/:id', requireAuth, requirePermission('canManageCampaigns'), async (req, res) => {
  try {
    const id = String(req.params.id);
    await prisma.campaign.delete({ where: { id } });
    emitSync('campaign:updated');
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kampanya silinemedi (kullanılmış olabilir; pasife alabilirsiniz).' });
  }
});

app.post('/api/campaigns/evaluate', requireAuth, async (req, res) => {
  try {
    const { plate, vehicleType = 'SEDAN', items = [], washCount } = req.body;
    let currentWashCount = typeof washCount === 'number' ? washCount : 0;

    if (plate && typeof washCount !== 'number') {
      const normalized = normalizePlate(String(plate));
      const v = await prisma.vehicle.findUnique({ where: { plate: normalized } });
      if (v) currentWashCount = v.washCount;
    }

    const [campaigns, catalogItems] = await Promise.all([
      prisma.campaign.findMany({ where: { isActive: true } }),
      prisma.catalogItem.findMany(),
    ]);
    const catalogMap = new Map(catalogItems.map((c) => [c.id, c]));
    const evaluated = evaluateCampaigns(
      campaigns,
      catalogMap,
      items as CartItemInput[],
      vehicleType,
      currentWashCount
    );
    res.json({ washCount: currentWashCount, eligibleCampaigns: evaluated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kampanya değerlendirilemedi.' });
  }
});

// ==================== İŞ EMİRLERİ (SAHA OPERASYON) ====================
app.get('/api/work-orders', requireAuth, async (req, res) => {
  try {
    const scope = String(req.query.scope || 'active'); // active | today | all
    const date = String(req.query.date || getLocalDateString());
    const plateQuery = String(req.query.plate || '').trim().toUpperCase();

    let where: Record<string, unknown> = {};
    if (scope === 'active') {
      where = { status: { in: ['WAITING', 'WASHING', 'READY'] } };
    } else if (scope === 'today') {
      where = { orderDate: date };
    }

    if (plateQuery) {
      where = {
        ...where,
        vehicle: { plate: { contains: plateQuery } },
      };
    }

    const orders = await prisma.workOrder.findMany({
      where,
      include: {
        vehicle: true,
        assignedStaff: { select: { id: true, name: true, roleLabel: true } },
        appliedCampaign: true,
        items: {
          include: { catalogItem: true },
        },
      },
      orderBy: [{ createdAt: 'asc' }],
    });

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'İş emirleri alınamadı.' });
  }
});

app.post('/api/work-orders', requireAuth, requirePermission('canManageVehicles'), async (req, res) => {
  try {
    const {
      plate: rawPlate,
      vehicleType = 'SEDAN',
      brandModel = '',
      customerName = '',
      customerPhone = '',
      vehicleNotes = '',
      notes = '',
      items = [],
      appliedCampaignId = null,
      assignedStaffId = null,
    } = req.body;

    const plate = normalizePlate(String(rawPlate || ''));
    if (!plate || plate.length < 4) {
      res.status(400).json({ error: 'Geçerli bir plaka giriniz.' });
      return;
    }

    const cartItems = (Array.isArray(items) ? items : []) as CartItemInput[];
    if (cartItems.length === 0) {
      res.status(400).json({ error: 'En az bir hizmet veya ürün seçmelisiniz.' });
      return;
    }

    // Araç kaydını bul veya oluştur/güncelle
    const vehicle = await prisma.vehicle.upsert({
      where: { plate },
      update: {
        vehicleType,
        ...(brandModel && { brandModel: String(brandModel).trim() }),
        ...(customerName && { customerName: String(customerName).trim() }),
        ...(customerPhone && { customerPhone: String(customerPhone).trim() }),
        ...(vehicleNotes !== undefined && { notes: String(vehicleNotes).trim() }),
      },
      create: {
        plate,
        vehicleType,
        brandModel: String(brandModel).trim() || null,
        customerName: String(customerName).trim() || null,
        customerPhone: String(customerPhone).trim() || null,
        notes: String(vehicleNotes).trim() || null,
      },
    });

    const catalogItems = await prisma.catalogItem.findMany();
    const catalogMap = new Map(catalogItems.map((c) => [c.id, c]));

    const orderItemsData: {
      catalogItemId: string;
      quantity: number;
      unitPrice: number;
      isFreeGift: boolean;
    }[] = [];

    let subtotal = 0;
    for (const line of cartItems) {
      const cat = catalogMap.get(line.catalogItemId);
      if (!cat) continue;
      const qty = Math.max(1, Number(line.quantity || 1));
      const unitPrice = getItemPrice(cat.pricesByVehicleType, vehicleType);
      subtotal += unitPrice * qty;
      orderItemsData.push({
        catalogItemId: cat.id,
        quantity: qty,
        unitPrice,
        isFreeGift: false,
      });
    }

    // Kampanya hesapla
    let discountAmount = 0;
    let validCampaignId: string | null = null;
    if (appliedCampaignId) {
      const campaign = await prisma.campaign.findUnique({ where: { id: String(appliedCampaignId) } });
      if (campaign && campaign.isActive) {
        const evaluated = evaluateCampaigns(
          [campaign],
          catalogMap,
          cartItems,
          vehicleType,
          vehicle.washCount
        );
        const match = evaluated[0];
        if (match) {
          validCampaignId = campaign.id;
          discountAmount = match.discountAmount;
          if (match.freeItemId) {
            orderItemsData.push({
              catalogItemId: match.freeItemId,
              quantity: 1,
              unitPrice: 0,
              isFreeGift: true,
            });
          }
        }
      }
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);
    const today = getLocalDateString();
    const lastToday = await prisma.workOrder.findFirst({
      where: { orderDate: today },
      orderBy: { orderNumber: 'desc' },
    });
    const orderNumber = (lastToday?.orderNumber ?? 0) + 1;

    const created = await prisma.workOrder.create({
      data: {
        orderNumber,
        orderDate: today,
        vehicleId: vehicle.id,
        status: 'WAITING',
        assignedStaffId: assignedStaffId || req.user?.id || null,
        appliedCampaignId: validCampaignId,
        subtotal,
        discountAmount,
        totalAmount,
        paymentMethod: 'UNPAID',
        notes: String(notes || '').trim() || null,
        items: { create: orderItemsData },
      },
      include: {
        vehicle: true,
        assignedStaff: { select: { id: true, name: true, roleLabel: true } },
        appliedCampaign: true,
        items: { include: { catalogItem: true } },
      },
    });

    emitSync('workorder:updated', { action: 'created', id: created.id });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'İş emri oluşturulamadı.' });
  }
});

app.patch('/api/work-orders/:id/status', requireAuth, requirePermission('canManageVehicles'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const status = String(req.body?.status || '');
    if (!['WAITING', 'WASHING', 'READY', 'CANCELLED'].includes(status)) {
      res.status(400).json({ error: 'Geçersiz durum değeri.' });
      return;
    }

    const updated = await prisma.workOrder.update({
      where: { id },
      data: {
        status,
        ...(status === 'WASHING' && { assignedStaffId: req.user?.id }),
        ...(status === 'CANCELLED' && { completedAt: new Date() }),
      },
      include: {
        vehicle: true,
        assignedStaff: { select: { id: true, name: true, roleLabel: true } },
        appliedCampaign: true,
        items: { include: { catalogItem: true } },
      },
    });

    emitSync('workorder:updated', { action: 'status', id: updated.id, status });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Durum güncellenemedi.' });
  }
});

app.post('/api/work-orders/:id/pay', requireAuth, requirePermission('canTakePayments'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const paymentMethod = String(req.body?.paymentMethod || '');
    if (!['CASH', 'CREDIT_CARD', 'IBAN', 'ON_ACCOUNT'].includes(paymentMethod)) {
      res.status(400).json({ error: 'Geçerli bir ödeme yöntemi seçiniz.' });
      return;
    }

    const existing = await prisma.workOrder.findUnique({
      where: { id },
      include: { vehicle: true, items: { include: { catalogItem: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'İş emri bulunamadı.' });
      return;
    }
    if (existing.status === 'DELIVERED') {
      res.status(409).json({ error: 'Bu iş emri zaten teslim edilmiş.' });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.workOrder.update({
        where: { id },
        data: {
          status: 'DELIVERED',
          paymentMethod,
          completedAt: new Date(),
        },
        include: {
          vehicle: true,
          assignedStaff: { select: { id: true, name: true, roleLabel: true } },
          appliedCampaign: true,
          items: { include: { catalogItem: true } },
        },
      });

      // Yıkama sayacını 1 artır
      await tx.vehicle.update({
        where: { id: existing.vehicleId },
        data: { washCount: { increment: 1 } },
      });

      // Ürün stoklarını düş
      for (const line of existing.items) {
        if (line.catalogItem.type === 'PRODUCT' && line.catalogItem.stockQuantity !== null) {
          await tx.catalogItem.update({
            where: { id: line.catalogItemId },
            data: {
              stockQuantity: Math.max(0, line.catalogItem.stockQuantity - line.quantity),
            },
          });
        }
      }

      // Kasa gelir hareketi oluştur
      const hasService = existing.items.some((l) => l.catalogItem.type === 'SERVICE');
      const category = hasService ? 'Araç Yıkama' : 'Ürün Satışı';
      const itemSummary = existing.items
        .map((l) => `${l.catalogItem.name}${l.quantity > 1 ? ` x${l.quantity}` : ''}`)
        .join(', ');

      await tx.cashTransaction.create({
        data: {
          type: 'INCOME',
          category,
          amount: existing.totalAmount,
          paymentMethod,
          description: `${existing.vehicle.plate} (#${existing.orderNumber}) — ${itemSummary}`,
          workOrderId: existing.id,
          createdById: req.user!.id,
        },
      });

      return updatedOrder;
    });

    emitSync('workorder:updated', { action: 'paid', id: result.id });
    emitSync('cash:updated');
    emitSync('catalog:updated');
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ödeme alınamadı.' });
  }
});

// ==================== GÜNLÜK KASA & GİDERLER ====================
app.get('/api/cash', requireAuth, requirePermission('canViewReports', 'canManageExpenses'), async (req, res) => {
  try {
    const dateStr = String(req.query.date || getLocalDateString());
    const typeFilter = String(req.query.type || 'ALL'); // ALL | INCOME | EXPENSE
    const methodFilter = String(req.query.paymentMethod || 'ALL');

    const start = new Date(`${dateStr}T00:00:00`);
    const end = new Date(`${dateStr}T23:59:59.999`);

    const allToday = await prisma.cashTransaction.findMany({
      where: {
        createdAt: { gte: start, lte: end },
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        workOrder: { select: { id: true, orderNumber: true, vehicle: { select: { plate: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let totalRevenue = 0;
    let cashIncome = 0;
    let cardIncome = 0;
    let ibanIncome = 0;
    let onAccountIncome = 0;
    let totalExpense = 0;
    let cashExpense = 0;

    for (const tx of allToday) {
      if (tx.type === 'INCOME') {
        totalRevenue += tx.amount;
        if (tx.paymentMethod === 'CASH') cashIncome += tx.amount;
        else if (tx.paymentMethod === 'CREDIT_CARD') cardIncome += tx.amount;
        else if (tx.paymentMethod === 'IBAN') ibanIncome += tx.amount;
        else if (tx.paymentMethod === 'ON_ACCOUNT') onAccountIncome += tx.amount;
      } else if (tx.type === 'EXPENSE') {
        totalExpense += tx.amount;
        if (tx.paymentMethod === 'CASH') cashExpense += tx.amount;
      }
    }

    const filtered = allToday.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (methodFilter !== 'ALL' && tx.paymentMethod !== methodFilter) return false;
      return true;
    });

    const deliveredCount = await prisma.workOrder.count({
      where: { orderDate: dateStr, status: 'DELIVERED' },
    });

    res.json({
      date: dateStr,
      summary: {
        totalRevenue,
        cashTotal: cashIncome,
        cardTotal: cardIncome,
        ibanTotal: ibanIncome,
        onAccountTotal: onAccountIncome,
        totalExpense,
        netCash: totalRevenue - totalExpense,
        cashDrawerBalance: cashIncome - cashExpense,
        deliveredCount,
      },
      transactions: filtered,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kasa raporu alınamadı.' });
  }
});

app.post('/api/cash/expense', requireAuth, requirePermission('canManageExpenses'), async (req, res) => {
  try {
    const { category, amount, paymentMethod = 'CASH', description = '' } = req.body;
    const numericAmount = Number(amount);
    if (!category || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      res.status(400).json({ error: 'Geçerli bir kategori ve tutar giriniz.' });
      return;
    }

    const created = await prisma.cashTransaction.create({
      data: {
        type: 'EXPENSE',
        category: String(category).trim(),
        amount: numericAmount,
        paymentMethod: ['CASH', 'CREDIT_CARD', 'IBAN', 'ON_ACCOUNT'].includes(paymentMethod)
          ? paymentMethod
          : 'CASH',
        description: String(description || '').trim(),
        createdById: req.user!.id,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    });

    emitSync('cash:updated');
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gider kaydedilemedi.' });
  }
});

app.delete('/api/cash/:id', requireAuth, requirePermission('canManageExpenses'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const tx = await prisma.cashTransaction.findUnique({ where: { id } });
    if (!tx) {
      res.status(404).json({ error: 'Hareket bulunamadı.' });
      return;
    }
    if (tx.workOrderId) {
      res.status(400).json({ error: 'İş emrine bağlı gelir kaydı silinemez.' });
      return;
    }
    await prisma.cashTransaction.delete({ where: { id } });
    emitSync('cash:updated');
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Kayıt silinemedi.' });
  }
});

app.get('/api/cash/export.csv', requireAuth, requirePermission('canViewReports'), async (req, res) => {
  try {
    const dateStr = String(req.query.date || getLocalDateString());
    const start = new Date(`${dateStr}T00:00:00`);
    const end = new Date(`${dateStr}T23:59:59.999`);

    const rows = await prisma.cashTransaction.findMany({
      where: { createdAt: { gte: start, lte: end } },
      include: { createdBy: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const methodLabels: Record<string, string> = {
      CASH: 'Nakit',
      CREDIT_CARD: 'Kredi Kartı (POS)',
      IBAN: 'IBAN / Havale',
      ON_ACCOUNT: 'Veresiye',
    };

    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const header = ['Saat', 'Tür', 'Kategori', 'Ödeme Yöntemi', 'Tutar (TL)', 'Açıklama', 'Personel']
      .map(escapeCsv)
      .join(';');

    const lines = rows.map((r) => {
      const time = new Date(r.createdAt).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return [
        time,
        r.type === 'INCOME' ? 'Gelir' : 'Gider',
        r.category,
        methodLabels[r.paymentMethod] || r.paymentMethod,
        r.type === 'INCOME' ? r.amount.toFixed(2) : (-r.amount).toFixed(2),
        r.description,
        r.createdBy.name,
      ]
        .map(escapeCsv)
        .join(';');
    });

    const csv = '\uFEFF' + [header, ...lines].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="baris-auto-kasa-${dateStr}.csv"`);
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'CSV dışa aktarılamadı.' });
  }
});

// ==================== FRONTEND STATİK SUNUM & BAŞLATICI ====================
export interface StartServerOptions {
  port?: number;
  dbPath?: string;
  backupsDir?: string;
  clientDistDir?: string;
  silentTerminal?: boolean;
}

let backupInterval: NodeJS.Timeout | null = null;
let staticRegistered = false;

function registerStaticFrontend(distDir: string) {
  if (staticRegistered) return;
  staticRegistered = true;
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

export async function startServer(options: StartServerOptions = {}) {
  const desiredPort = options.port ?? DEFAULT_PORT;
  if (options.dbPath) activeDbPath = options.dbPath;
  if (options.backupsDir) activeBackupsDir = options.backupsDir;
  if (options.clientDistDir) activeClientDistDir = options.clientDistDir;

  registerStaticFrontend(activeClientDistDir);

  const listenOn = (port: number) =>
    new Promise<number>((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.off('error', onError);
        if (err.code === 'EADDRINUSE' && port !== 0) {
          resolve(listenOn(0));
        } else {
          reject(err);
        }
      };
      server.once('error', onError);
      server.listen(port, '0.0.0.0', () => {
        server.off('error', onError);
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        resolve(boundPort);
      });
    });

  activePort = await listenOn(desiredPort);

  backupDatabase(activeDbPath, activeBackupsDir);
  backupInterval = setInterval(() => {
    backupDatabase(activeDbPath, activeBackupsDir);
  }, 6 * 60 * 60 * 1000);

  if (!options.silentTerminal) {
    const lanIp = getLanIpAddress();
    const lanUrl = `http://${lanIp}:${activePort}`;
    console.log('\n======================================================');
    console.log('   BARIŞ AUTO — OTO YIKAMA YÖNETİM SİSTEMİ AKTİF');
    console.log('======================================================');
    console.log(`  PC (Yerel) : http://localhost:${activePort}`);
    console.log(`  iPhone/LAN : ${lanUrl}`);
    console.log('  Varsayılan Yönetici PIN : 1234');
    console.log('  Varsayılan Personel PIN : 0000');
    console.log('------------------------------------------------------');
    console.log('  iPhone / iPad ile bağlanmak için QR kodu okutun:\n');
    qrcodeTerminal.generate(lanUrl, { small: true });
    console.log('======================================================\n');
  }

  return {
    port: activePort,
    close: async () => {
      if (backupInterval) clearInterval(backupInterval);
      backupDatabase(activeDbPath, activeBackupsDir);
      io.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await prisma.$disconnect();
    },
  };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Sunucu başlatma hatası:', err);
    process.exit(1);
  });

  process.on('SIGINT', async () => {
    backupDatabase(activeDbPath, activeBackupsDir);
    await prisma.$disconnect();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    backupDatabase(activeDbPath, activeBackupsDir);
    await prisma.$disconnect();
    process.exit(0);
  });
}
