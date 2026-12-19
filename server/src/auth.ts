import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { prisma } from './prisma';

const SECRET = process.env.APP_SECRET || 'baris-auto-local-lan-secret-2026';

export type PermissionKey =
  | 'canManageVehicles'
  | 'canTakePayments'
  | 'canManageServices'
  | 'canManageCampaigns'
  | 'canViewReports'
  | 'canManageExpenses'
  | 'canManageUsers';

export interface AuthUser {
  id: string;
  name: string;
  roleLabel: string;
  isActive: boolean;
  canManageVehicles: boolean;
  canTakePayments: boolean;
  canManageServices: boolean;
  canManageCampaigns: boolean;
  canViewReports: boolean;
  canManageExpenses: boolean;
  canManageUsers: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): { uid: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.uid === 'string') return { uid: data.uid };
    return null;
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const tokenFromQuery = typeof req.query.token === 'string' ? req.query.token : undefined;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : tokenFromQuery;

  if (!token) {
    res.status(401).json({ error: 'Oturum gerekli. Lütfen PIN ile giriş yapın.' });
    return;
  }

  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Geçersiz oturum. Lütfen tekrar giriş yapın.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: verified.uid } });
  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Kullanıcı aktif değil.' });
    return;
  }

  req.user = {
    id: user.id,
    name: user.name,
    roleLabel: user.roleLabel,
    isActive: user.isActive,
    canManageVehicles: user.canManageVehicles,
    canTakePayments: user.canTakePayments,
    canManageServices: user.canManageServices,
    canManageCampaigns: user.canManageCampaigns,
    canViewReports: user.canViewReports,
    canManageExpenses: user.canManageExpenses,
    canManageUsers: user.canManageUsers,
  };
  next();
}

export function requirePermission(...keys: PermissionKey[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Oturum gerekli.' });
      return;
    }
    const allowed = keys.some((k) => req.user![k]);
    if (!allowed) {
      res.status(403).json({ error: 'Bu işlem için yetkiniz bulunmuyor.' });
      return;
    }
    next();
  };
}
