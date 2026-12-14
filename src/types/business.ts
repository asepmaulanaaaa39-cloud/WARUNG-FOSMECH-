export type BusinessType = 'atk-print' | 'kuliner' | 'retail' | 'jasa';

export interface BusinessProfile {
  name: string;
  type: BusinessType;
  address: string;
  phone: string;
  taxRate: number;
  receiptFooter: string;
  logoUrl?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  initialStock?: number;
  minStock: number;
  unit: string;
  trackStock: boolean;
  flexiblePrice?: boolean;
  imageUrl?: string;
  updatedByName?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  price: number;
  cost: number;
  qty: number;
  imageUrl?: string;
}

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer Bank' | 'Kartu';

export interface SaleTransaction {
  id: string;
  createdAt: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  totalCost: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  customerId: string | null;
  customerName: string;
  customerPhone?: string;
  notes: string;
  createdByName?: string;
}

export const CASH_DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500] as const;

export interface CashDrawerAccount {
  id: string;
  name: string;
  description: string;
  counts: Record<number, number>;
  updatedAt: string;
}

export type CashflowType = 'income' | 'expense';

export interface CashflowEntry {
  id: string;
  date: string;
  type: CashflowType;
  category: string;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod | 'Lainnya';
  wallet?: string;
  referenceId?: string;
  createdByName?: string;
}

export interface BusinessState {
  profile: BusinessProfile;
  products: Product[];
  customers: Customer[];
  sales: SaleTransaction[];
  cashflow: CashflowEntry[];
  cashDrawers: CashDrawerAccount[];
}

export type WorkspaceRole = 'admin' | 'staff';

export type WorkspaceAccessPhase =
  | 'local'
  | 'checking'
  | 'uninitialized'
  | 'pending_approval'
  | 'active';

export interface WorkspaceMember {
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  joinedVia: 'owner' | 'invite' | 'code' | 'approved';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceInvite {
  id: string;
  email: string;
  role: WorkspaceRole;
  invitedBy: string;
  createdAt: string;
}

export interface WorkspaceJoinRequest {
  uid: string;
  email: string;
  displayName: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface WorkspaceTeamConfig {
  joinCode: string;
  joinCodeEnabled: boolean;
  ownerId: string;
  updatedByName?: string;
}

export type NavSection =
  | 'overview'
  | 'pos'
  | 'products'
  | 'finance'
  | 'customers'
  | 'settings';
