export type TransactionType = 'sale' | 'expense' | 'pix_in' | 'pix_out';

export type SaleCategory = 'product' | 'service';

export type PaymentMethod = 'cash' | 'pix' | 'debit' | 'credit';

export type SyncStatus = 'pending' | 'synced' | 'deleted';

export type TabId = 'inicio' | 'pix' | 'produtos' | 'relatorios' | 'historico' | 'ajustes' | 'admin';

export type UserRole = 'superadmin' | 'admin' | 'user';
export type AccountStatus = 'active' | 'suspended';
export type SubscriptionPlan = 'free' | 'pro' | 'reseller';

export interface Product {
  id: string;
  name: string;
  costPrice: number;
  salePrice: number;
  createdAt: number;
  updatedAt: number;
  syncStatus: SyncStatus;
  cloudCreated?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  description: string;
  category?: SaleCategory;
  paymentMethod?: PaymentMethod;
  productId?: string;
  productName?: string;
  quantity?: number;
  unitCost?: number;
  unitPrice?: number;
  amount: number;
  occurredAt: number;
  createdAt: number;
  updatedAt: number;
  syncStatus: SyncStatus;
  cloudCreated?: boolean;
}

export interface BusinessSettings {
  id: 'business';
  businessName: string;
  ownerName: string;
  lastSyncAt: number | null;
  updatedAt: number;
  syncStatus: 'pending' | 'synced';
  cloudCreated?: boolean;
}

export interface CloudUserRecord {
  uid: string;
  displayName: string;
  email: string;
  businessName: string;
  status: AccountStatus;
  plan: SubscriptionPlan;
  trialDays: number;
  createdAtMs: number;
}

export interface AuthorizedClient {
  id: string;
  email: string;
  name: string;
  businessName: string;
  active: boolean;
  plan: SubscriptionPlan;
  trialDays: number;
  createdBy: string;
  createdAtMs: number;
}

export interface UserAccessState {
  role: UserRole;
  adminRecord: AdminMember | null;
  accountStatus: AccountStatus;
  accountPlan: SubscriptionPlan;
  trialDays: number;
  trialDaysLeft: number;
  trialExpired: boolean;
  isAuthorizedClient: boolean;
  hasCloudProfile: boolean;
}

export interface AdminMember {
  uid: string;
  email: string;
  name: string;
  active: boolean;
  canManageUsers: boolean;
  canManagePlans: boolean;
  createdBy: string;
}

export interface GlobalAppConfig {
  appName: string;
  supportContact: string;
  globalNotice: string;
  maintenanceMode: boolean;
  allowNewSignups: boolean;
}
