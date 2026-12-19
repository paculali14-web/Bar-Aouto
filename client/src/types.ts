export type VehicleType = 'SEDAN' | 'SUV' | 'HATCHBACK' | 'COMMERCIAL' | 'MOTORCYCLE';
export type WorkOrderStatus = 'WAITING' | 'WASHING' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'CREDIT_CARD' | 'IBAN' | 'ON_ACCOUNT' | 'UNPAID';
export type CampaignType = 'LOYALTY_COUNT' | 'DISCOUNT_PERCENT' | 'DISCOUNT_FIXED' | 'FREE_ITEM';

export interface UserProfile {
  id: string;
  name: string;
  pinCode?: string;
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

export interface Vehicle {
  id: string;
  plate: string;
  vehicleType: VehicleType;
  brandModel?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  washCount: number;
  notes?: string | null;
}

export interface CatalogItem {
  id: string;
  name: string;
  type: 'SERVICE' | 'PRODUCT';
  pricesByVehicleType: Record<string, number>;
  stockQuantity: number | null;
  isActive: boolean;
}

export interface Campaign {
  id: string;
  name: string;
  campaignType: CampaignType;
  triggerWashCount: number | null;
  discountValue: number;
  targetItemIds: string[];
  freeItemId?: string | null;
  isActive: boolean;
  validUntil?: string | null;
}

export interface EvaluatedCampaign {
  campaignId: string;
  name: string;
  campaignType: CampaignType;
  description: string;
  discountAmount: number;
  freeItemId?: string | null;
  freeItemName?: string | null;
}

export interface WorkOrderItem {
  id: string;
  catalogItemId: string;
  quantity: number;
  unitPrice: number;
  isFreeGift: boolean;
  catalogItem: {
    id: string;
    name: string;
    type: 'SERVICE' | 'PRODUCT';
  };
}

export interface WorkOrder {
  id: string;
  orderNumber: number;
  orderDate: string;
  vehicleId: string;
  vehicle: Vehicle;
  status: WorkOrderStatus;
  assignedStaff?: { id: string; name: string; roleLabel: string } | null;
  appliedCampaign?: Campaign | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  createdAt: string;
  completedAt?: string | null;
  items: WorkOrderItem[];
}

export interface CashTransaction {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  description: string;
  workOrderId?: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface CashSummary {
  totalRevenue: number;
  cashTotal: number;
  cardTotal: number;
  ibanTotal: number;
  onAccountTotal: number;
  totalExpense: number;
  netCash: number;
  cashDrawerBalance: number;
  deliveredCount: number;
}

export interface NetworkInfo {
  brand: string;
  port: number;
  localUrl: string;
  lanIp: string;
  lanUrl: string;
  qrDataUrl: string;
  latestBackup: string | null;
}

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  SEDAN: 'Sedan',
  SUV: 'SUV / Jeep',
  HATCHBACK: 'Hatchback',
  COMMERCIAL: 'Ticari',
  MOTORCYCLE: 'Motosiklet',
};

export const VEHICLE_TYPES: VehicleType[] = [
  'SEDAN',
  'SUV',
  'HATCHBACK',
  'COMMERCIAL',
  'MOTORCYCLE',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Nakit',
  CREDIT_CARD: 'Kredi Kartı (POS)',
  IBAN: 'IBAN / Havale',
  ON_ACCOUNT: 'Veresiye / Cari',
  UNPAID: 'Ödenmedi',
};

export const CAMPAIGN_TYPE_LABELS: Record<CampaignType, string> = {
  LOYALTY_COUNT: 'Sadakat Sayacı (N. Yıkama)',
  DISCOUNT_PERCENT: 'Yüzde (%) İndirim',
  DISCOUNT_FIXED: 'Sabit TL İndirim',
  FREE_ITEM: 'Hediye Hizmet / Ürün',
};

export const EXPENSE_CATEGORIES = [
  'Malzeme / Şampuan Alımı',
  'Yemek / İkram',
  'Personel Avans',
  'Elektrik / Su / Fatura',
  'Bakım / Onarım',
  'Diğer',
];
