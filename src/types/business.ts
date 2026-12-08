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
}

export interface BusinessState {
  profile: BusinessProfile;
  products: Product[];
  customers: Customer[];
  sales: SaleTransaction[];
  cashflow: CashflowEntry[];
  cashDrawers: CashDrawerAccount[];
}

export type NavSection =
  | 'overview'
  | 'pos'
  | 'products'
  | 'finance'
  | 'customers'
  | 'settings';
