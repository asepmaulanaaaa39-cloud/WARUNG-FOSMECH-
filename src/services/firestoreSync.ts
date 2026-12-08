import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CASH_DENOMINATIONS,
  type BusinessProfile,
  type BusinessState,
  type CashDrawerAccount,
  type CashflowEntry,
  type Customer,
  type Product,
  type SaleItem,
  type SaleTransaction,
} from '../types/business';

export function toSafeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

export function timestampToIso(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallback || new Date().toISOString();
}

export function toStringCounts(counts: Record<number, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const denom of CASH_DENOMINATIONS) {
    result[String(denom)] = Math.max(0, Math.floor(Number(counts[denom]) || 0));
  }
  return result;
}

export function toNumericCounts(raw: unknown): Record<number, number> {
  const result: Record<number, number> = {};
  const map = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  for (const denom of CASH_DENOMINATIONS) {
    result[denom] = Math.max(0, Math.floor(Number(map[String(denom)]) || 0));
  }
  return result;
}

function sanitizeImage(val?: string): string | undefined {
  if (!val || typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 120000) return undefined;
  return trimmed;
}

export function buildProfileCreateDoc(uid: string, profile: BusinessProfile): DocumentData {
  const docData: DocumentData = {
    ownerId: uid,
    name: profile.name.trim().slice(0, 120) || 'WARUNG FOSMECH',
    type: profile.type,
    address: (profile.address || '').trim().slice(0, 300),
    phone: (profile.phone || '').trim().slice(0, 40),
    taxRate: Math.max(0, Math.min(100, Number(profile.taxRate) || 0)),
    receiptFooter: (profile.receiptFooter || '').trim().slice(0, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const safeLogo = sanitizeImage(profile.logoUrl);
  if (safeLogo !== undefined) {
    docData.logoUrl = safeLogo;
  } else if (profile.logoUrl === '') {
    docData.logoUrl = '';
  }
  return docData;
}

export function buildProfileUpdateDoc(updates: Partial<BusinessProfile>): DocumentData {
  const docData: DocumentData = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) {
    docData.name = updates.name.trim().slice(0, 120) || 'WARUNG FOSMECH';
  }
  if (updates.type !== undefined) {
    docData.type = updates.type;
  }
  if (updates.address !== undefined) {
    docData.address = updates.address.trim().slice(0, 300);
  }
  if (updates.phone !== undefined) {
    docData.phone = updates.phone.trim().slice(0, 40);
  }
  if (updates.taxRate !== undefined) {
    docData.taxRate = Math.max(0, Math.min(100, Number(updates.taxRate) || 0));
  }
  if (updates.receiptFooter !== undefined) {
    docData.receiptFooter = updates.receiptFooter.trim().slice(0, 300);
  }
  if (updates.logoUrl !== undefined) {
    const safeLogo = sanitizeImage(updates.logoUrl);
    docData.logoUrl = safeLogo ?? '';
  }
  return docData;
}

export function buildProductCreateDoc(uid: string, product: Product): DocumentData {
  const docData: DocumentData = {
    ownerId: uid,
    sku: (product.sku || 'SKU').trim().slice(0, 40) || 'SKU',
    name: (product.name || 'Produk').trim().slice(0, 160) || 'Produk',
    category: (product.category || 'Umum').trim().slice(0, 80) || 'Umum',
    price: Math.max(0, Number(product.price) || 0),
    cost: Math.max(0, Number(product.cost) || 0),
    stock: Math.max(0, Number(product.stock) || 0),
    minStock: Math.max(0, Number(product.minStock) || 0),
    unit: (product.unit || 'pcs').trim().slice(0, 32) || 'pcs',
    trackStock: Boolean(product.trackStock),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (product.initialStock !== undefined) {
    docData.initialStock = Math.max(0, Number(product.initialStock) || 0);
  }
  if (product.flexiblePrice !== undefined) {
    docData.flexiblePrice = Boolean(product.flexiblePrice);
  }
  const safeImg = sanitizeImage(product.imageUrl);
  if (safeImg !== undefined) {
    docData.imageUrl = safeImg;
  }
  return docData;
}

export function buildProductUpdateDoc(updates: Partial<Product>): DocumentData {
  const docData: DocumentData = {
    updatedAt: serverTimestamp(),
  };
  if (updates.sku !== undefined) docData.sku = updates.sku.trim().slice(0, 40) || 'SKU';
  if (updates.name !== undefined) docData.name = updates.name.trim().slice(0, 160) || 'Produk';
  if (updates.category !== undefined) docData.category = updates.category.trim().slice(0, 80) || 'Umum';
  if (updates.price !== undefined) docData.price = Math.max(0, Number(updates.price) || 0);
  if (updates.cost !== undefined) docData.cost = Math.max(0, Number(updates.cost) || 0);
  if (updates.stock !== undefined) docData.stock = Math.max(0, Number(updates.stock) || 0);
  if (updates.initialStock !== undefined) {
    docData.initialStock = Math.max(0, Number(updates.initialStock) || 0);
  }
  if (updates.minStock !== undefined) docData.minStock = Math.max(0, Number(updates.minStock) || 0);
  if (updates.unit !== undefined) docData.unit = updates.unit.trim().slice(0, 32) || 'pcs';
  if (updates.trackStock !== undefined) docData.trackStock = Boolean(updates.trackStock);
  if (updates.flexiblePrice !== undefined) docData.flexiblePrice = Boolean(updates.flexiblePrice);
  if (updates.imageUrl !== undefined) {
    const safeImg = sanitizeImage(updates.imageUrl);
    docData.imageUrl = safeImg ?? '';
  }
  return docData;
}

export function buildCustomerCreateDoc(uid: string, customer: Customer): DocumentData {
  return {
    ownerId: uid,
    name: (customer.name || 'Pelanggan').trim().slice(0, 120) || 'Pelanggan',
    phone: (customer.phone || '').trim().slice(0, 40),
    email: (customer.email || '').trim().slice(0, 120),
    notes: (customer.notes || '').trim().slice(0, 500),
    customerSince: (customer.createdAt || new Date().toISOString()).slice(0, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildCustomerUpdateDoc(updates: Partial<Customer>): DocumentData {
  const docData: DocumentData = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) docData.name = updates.name.trim().slice(0, 120) || 'Pelanggan';
  if (updates.phone !== undefined) docData.phone = updates.phone.trim().slice(0, 40);
  if (updates.email !== undefined) docData.email = updates.email.trim().slice(0, 120);
  if (updates.notes !== undefined) docData.notes = updates.notes.trim().slice(0, 500);
  return docData;
}

function sanitizeSaleItem(item: SaleItem): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    productId: toSafeDocId(item.productId),
    sku: (item.sku || 'SKU').slice(0, 40),
    name: (item.name || 'Produk').slice(0, 160),
    unit: (item.unit || 'pcs').slice(0, 32),
    price: Math.max(0, Number(item.price) || 0),
    cost: Math.max(0, Number(item.cost) || 0),
    qty: Math.max(1, Number(item.qty) || 1),
  };
  const safeImg = sanitizeImage(item.imageUrl);
  if (safeImg !== undefined && safeImg.length <= 2048) {
    clean.imageUrl = safeImg;
  }
  return clean;
}

export function buildSaleCreateDoc(uid: string, sale: SaleTransaction): DocumentData {
  const docData: DocumentData = {
    ownerId: uid,
    items: sale.items.slice(0, 100).map(sanitizeSaleItem),
    subtotal: Math.max(0, Number(sale.subtotal) || 0),
    discount: Math.max(0, Number(sale.discount) || 0),
    tax: Math.max(0, Number(sale.tax) || 0),
    total: Math.max(0, Number(sale.total) || 0),
    totalCost: Math.max(0, Number(sale.totalCost) || 0),
    paymentMethod: sale.paymentMethod,
    amountPaid: Math.max(0, Number(sale.amountPaid) || 0),
    change: Math.max(0, Number(sale.change) || 0),
    customerId: sale.customerId ? toSafeDocId(sale.customerId) : null,
    customerName: (sale.customerName || 'Pelanggan Umum').trim().slice(0, 120) || 'Pelanggan Umum',
    notes: (sale.notes || '').trim().slice(0, 500),
    transactionAt: (sale.createdAt || new Date().toISOString()).slice(0, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (sale.customerPhone && sale.customerPhone.trim()) {
    docData.customerPhone = sale.customerPhone.trim().slice(0, 40);
  }
  return docData;
}

export function buildCashflowCreateDoc(uid: string, entry: CashflowEntry): DocumentData {
  const docData: DocumentData = {
    ownerId: uid,
    date: (entry.date || new Date().toISOString()).slice(0, 64),
    type: entry.type,
    category: (entry.category || 'Umum').trim().slice(0, 80) || 'Umum',
    description: (entry.description || '-').trim().slice(0, 300) || '-',
    amount: Math.max(0, Number(entry.amount) || 0),
    paymentMethod: entry.paymentMethod,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (entry.wallet && entry.wallet.trim()) {
    docData.wallet = entry.wallet.trim().slice(0, 80);
  }
  if (entry.referenceId && entry.referenceId.trim()) {
    docData.referenceId = toSafeDocId(entry.referenceId.trim());
  }
  return docData;
}

export function buildCashDrawerCreateDoc(uid: string, drawer: CashDrawerAccount): DocumentData {
  return {
    ownerId: uid,
    name: (drawer.name || 'Kas').trim().slice(0, 100) || 'Kas',
    description: (drawer.description || '').trim().slice(0, 200),
    counts: toStringCounts(drawer.counts),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function checkStoreExists(uid: string): Promise<boolean> {
  const storePath = `stores/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'stores', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, storePath);
  }
}

async function commitBatchedWrites(
  ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }>,
  pathContext: string
): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.kind === 'delete') {
        batch.delete(op.ref);
      } else if (op.data) {
        batch.set(op.ref, op.data);
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, pathContext);
    }
  }
}

export async function seedStoreToFirestore(
  uid: string,
  state: BusinessState,
  options?: { storeExists?: boolean }
): Promise<void> {
  const ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [];

  if (options?.storeExists) {
    const profilePath = `stores/${uid}`;
    try {
      await updateDoc(
        doc(db, 'stores', uid),
        buildProfileUpdateDoc({
          ...state.profile,
          logoUrl: state.profile.logoUrl ?? '',
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, profilePath);
    }
  } else {
    ops.push({
      ref: doc(db, 'stores', uid),
      data: buildProfileCreateDoc(uid, state.profile),
      kind: 'set',
    });
  }

  for (const p of state.products) {
    ops.push({
      ref: doc(db, 'stores', uid, 'products', toSafeDocId(p.id)),
      data: buildProductCreateDoc(uid, p),
      kind: 'set',
    });
  }
  for (const c of state.customers) {
    ops.push({
      ref: doc(db, 'stores', uid, 'customers', toSafeDocId(c.id)),
      data: buildCustomerCreateDoc(uid, c),
      kind: 'set',
    });
  }
  for (const s of state.sales) {
    if (s.items.length === 0) continue;
    ops.push({
      ref: doc(db, 'stores', uid, 'sales', toSafeDocId(s.id)),
      data: buildSaleCreateDoc(uid, s),
      kind: 'set',
    });
  }
  for (const cf of state.cashflow) {
    ops.push({
      ref: doc(db, 'stores', uid, 'cashflow', toSafeDocId(cf.id)),
      data: buildCashflowCreateDoc(uid, cf),
      kind: 'set',
    });
  }
  for (const drawer of state.cashDrawers) {
    ops.push({
      ref: doc(db, 'stores', uid, 'cashDrawers', toSafeDocId(drawer.id)),
      data: buildCashDrawerCreateDoc(uid, drawer),
      kind: 'set',
    });
  }

  if (ops.length > 0) {
    await commitBatchedWrites(ops, `stores/${uid}`);
  }
}

export async function replaceStoreInFirestore(uid: string, nextState: BusinessState): Promise<void> {
  const subcollections = ['products', 'customers', 'sales', 'cashflow', 'cashDrawers'] as const;
  const deleteOps: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [];

  for (const sub of subcollections) {
    const path = `stores/${uid}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'stores', uid, sub), where('ownerId', '==', uid), limit(500))
      );
      snap.forEach((docSnap) => {
        deleteOps.push({ ref: docSnap.ref, data: null, kind: 'delete' });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }

  if (deleteOps.length > 0) {
    await commitBatchedWrites(deleteOps, `stores/${uid}`);
  }

  const storeExists = await checkStoreExists(uid);
  await seedStoreToFirestore(uid, nextState, { storeExists });
}

export async function syncUpdateProfile(uid: string, updates: Partial<BusinessProfile>): Promise<void> {
  const path = `stores/${uid}`;
  try {
    await updateDoc(doc(db, 'stores', uid), buildProfileUpdateDoc(updates));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAddProduct(uid: string, product: Product): Promise<void> {
  const id = toSafeDocId(product.id);
  const path = `stores/${uid}/products/${id}`;
  try {
    await setDoc(doc(db, 'stores', uid, 'products', id), buildProductCreateDoc(uid, product));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateProduct(
  uid: string,
  productId: string,
  updates: Partial<Product>
): Promise<void> {
  const id = toSafeDocId(productId);
  const path = `stores/${uid}/products/${id}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'products', id), buildProductUpdateDoc(updates));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteProduct(uid: string, productId: string): Promise<void> {
  const id = toSafeDocId(productId);
  const path = `stores/${uid}/products/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'products', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAddCustomer(uid: string, customer: Customer): Promise<void> {
  const id = toSafeDocId(customer.id);
  const path = `stores/${uid}/customers/${id}`;
  try {
    await setDoc(doc(db, 'stores', uid, 'customers', id), buildCustomerCreateDoc(uid, customer));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateCustomer(
  uid: string,
  customerId: string,
  updates: Partial<Customer>
): Promise<void> {
  const id = toSafeDocId(customerId);
  const path = `stores/${uid}/customers/${id}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'customers', id), buildCustomerUpdateDoc(updates));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteCustomer(uid: string, customerId: string): Promise<void> {
  const id = toSafeDocId(customerId);
  const path = `stores/${uid}/customers/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncCreateSaleBundle(
  uid: string,
  sale: SaleTransaction,
  cashEntry: CashflowEntry,
  stockUpdates: Array<{ productId: string; nextStock: number }>,
  customerPhoneBackfill?: { customerId: string; phone: string }
): Promise<void> {
  const saleId = toSafeDocId(sale.id);
  const cfId = toSafeDocId(cashEntry.id);
  const path = `stores/${uid}/sales/${saleId}`;

  const batch = writeBatch(db);
  batch.set(doc(db, 'stores', uid, 'sales', saleId), buildSaleCreateDoc(uid, sale));
  batch.set(doc(db, 'stores', uid, 'cashflow', cfId), buildCashflowCreateDoc(uid, cashEntry));

  for (const upd of stockUpdates) {
    batch.update(doc(db, 'stores', uid, 'products', toSafeDocId(upd.productId)), {
      stock: Math.max(0, upd.nextStock),
      updatedAt: serverTimestamp(),
    });
  }

  if (customerPhoneBackfill) {
    batch.update(doc(db, 'stores', uid, 'customers', toSafeDocId(customerPhoneBackfill.customerId)), {
      phone: customerPhoneBackfill.phone.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncAddCashflow(uid: string, entry: CashflowEntry): Promise<void> {
  const id = toSafeDocId(entry.id);
  const path = `stores/${uid}/cashflow/${id}`;
  try {
    await setDoc(doc(db, 'stores', uid, 'cashflow', id), buildCashflowCreateDoc(uid, entry));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncDeleteCashflow(uid: string, entryId: string): Promise<void> {
  const id = toSafeDocId(entryId);
  const path = `stores/${uid}/cashflow/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'cashflow', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAddCashDrawer(uid: string, drawer: CashDrawerAccount): Promise<void> {
  const id = toSafeDocId(drawer.id);
  const path = `stores/${uid}/cashDrawers/${id}`;
  try {
    await setDoc(doc(db, 'stores', uid, 'cashDrawers', id), buildCashDrawerCreateDoc(uid, drawer));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateCashDrawerCounts(
  uid: string,
  drawerId: string,
  counts: Record<number, number>
): Promise<void> {
  const id = toSafeDocId(drawerId);
  const path = `stores/${uid}/cashDrawers/${id}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'cashDrawers', id), {
      counts: toStringCounts(counts),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export const FIRESTORE_LIMITS = {
  PRODUCTS: 300,
  CUSTOMERS: 300,
  SALES: 300,
  CASHFLOW: 400,
  CASH_DRAWERS: 50,
};

export { limit };
