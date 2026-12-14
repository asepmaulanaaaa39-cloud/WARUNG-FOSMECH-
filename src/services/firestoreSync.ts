import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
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
  type WorkspaceInvite,
  type WorkspaceJoinRequest,
  type WorkspaceRole,
} from '../types/business';

export const SHARED_WORKSPACE_ID = 'warung-fosmech';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'asepmaulanaaaa393@gmail.com';

export interface WorkspaceActor {
  uid: string;
  email: string;
  displayName: string;
}

export function toSafeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

export function emailToInviteId(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hex = '';
  for (let i = 0; i < normalized.length; i += 1) {
    hex += normalized.charCodeAt(i).toString(16).padStart(2, '0');
  }
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(16).padStart(8, '0');
  return `${hex.slice(0, 80)}_${suffix}`;
}

export function generateJoinCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += alphabet[bytes[i] % alphabet.length];
  }
  return result;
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

function actorLabel(actor: WorkspaceActor): string {
  return (actor.displayName || actor.email || 'Anggota').trim().slice(0, 120) || 'Anggota';
}

export function buildWorkspaceCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  profile: BusinessProfile,
  joinCode: string,
  joinCodeEnabled = true
): DocumentData {
  const docData: DocumentData = {
    workspaceId,
    ownerId: actor.uid,
    name: profile.name.trim().slice(0, 120) || 'WARUNG FOSMECH',
    type: profile.type,
    address: (profile.address || '').trim().slice(0, 300),
    phone: (profile.phone || '').trim().slice(0, 40),
    taxRate: Math.max(0, Math.min(100, Number(profile.taxRate) || 0)),
    receiptFooter: (profile.receiptFooter || '').trim().slice(0, 300),
    joinCode,
    joinCodeEnabled,
    updatedBy: actor.uid,
    updatedByName: actorLabel(actor),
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

export function buildWorkspaceProfileUpdateDoc(
  actor: WorkspaceActor,
  updates: Partial<BusinessProfile>
): DocumentData {
  const docData: DocumentData = {
    updatedBy: actor.uid,
    updatedByName: actorLabel(actor),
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

export function buildWorkspaceProductCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  product: Product
): DocumentData {
  const docData: DocumentData = {
    workspaceId,
    createdBy: actor.uid,
    updatedBy: actor.uid,
    updatedByName: actorLabel(actor),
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

export function buildWorkspaceProductUpdateDoc(
  actor: WorkspaceActor,
  updates: Partial<Product>
): DocumentData {
  const docData: DocumentData = {
    updatedBy: actor.uid,
    updatedByName: actorLabel(actor),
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

export function buildWorkspaceCustomerCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  customer: Customer
): DocumentData {
  return {
    workspaceId,
    createdBy: actor.uid,
    updatedBy: actor.uid,
    name: (customer.name || 'Pelanggan').trim().slice(0, 120) || 'Pelanggan',
    phone: (customer.phone || '').trim().slice(0, 40),
    email: (customer.email || '').trim().slice(0, 120),
    notes: (customer.notes || '').trim().slice(0, 500),
    customerSince: (customer.createdAt || new Date().toISOString()).slice(0, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildWorkspaceCustomerUpdateDoc(
  actor: WorkspaceActor,
  updates: Partial<Customer>
): DocumentData {
  const docData: DocumentData = {
    updatedBy: actor.uid,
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

export function buildWorkspaceSaleCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  sale: SaleTransaction
): DocumentData {
  const docData: DocumentData = {
    workspaceId,
    createdBy: actor.uid,
    createdByName: actorLabel(actor),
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

export function buildWorkspaceCashflowCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  entry: CashflowEntry
): DocumentData {
  const docData: DocumentData = {
    workspaceId,
    createdBy: actor.uid,
    createdByName: actorLabel(actor),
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

export function buildWorkspaceCashDrawerCreateDoc(
  workspaceId: string,
  actor: WorkspaceActor,
  drawer: CashDrawerAccount
): DocumentData {
  return {
    workspaceId,
    createdBy: actor.uid,
    updatedBy: actor.uid,
    name: (drawer.name || 'Kas').trim().slice(0, 100) || 'Kas',
    description: (drawer.description || '').trim().slice(0, 200),
    counts: toStringCounts(drawer.counts),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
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

export async function checkWorkspaceDirectory(
  workspaceId: string
): Promise<{ initialized: boolean; name?: string }> {
  const path = `workspaceDirectory/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaceDirectory', workspaceId));
    if (!snap.exists()) return { initialized: false };
    const data = snap.data();
    return {
      initialized: Boolean(data.initialized),
      name: typeof data.name === 'string' ? data.name : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkWorkspaceExists(workspaceId: string): Promise<boolean> {
  const path = `workspaces/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkWorkspaceMembership(
  workspaceId: string,
  uid: string
): Promise<{ isMember: boolean; role: WorkspaceRole | null }> {
  const path = `workspaces/${workspaceId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'members', uid));
    if (!snap.exists()) return { isMember: false, role: null };
    const role = snap.data().role === 'admin' ? 'admin' : 'staff';
    return { isMember: true, role };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function findInviteForEmail(
  workspaceId: string,
  email: string
): Promise<WorkspaceInvite | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const path = `workspaces/${workspaceId}/invites`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'workspaces', workspaceId, 'invites'),
        where('workspaceId', '==', workspaceId),
        where('email', '==', normalized),
        limit(1)
      )
    );
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data();
    return {
      id: d.id,
      email: String(data.email ?? normalized),
      role: data.role === 'admin' ? 'admin' : 'staff',
      invitedBy: String(data.invitedBy ?? ''),
      createdAt: timestampToIso(data.createdAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function readLegacyPersonalStore(uid: string): Promise<BusinessState | null> {
  try {
    const storeSnap = await getDoc(doc(db, 'stores', uid));
    if (!storeSnap.exists()) return null;
    const sd = storeSnap.data();

    const [prodSnap, custSnap, saleSnap, cfSnap, drawerSnap] = await Promise.all([
      getDocs(query(collection(db, 'stores', uid, 'products'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'stores', uid, 'customers'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'stores', uid, 'sales'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'stores', uid, 'cashflow'), where('ownerId', '==', uid), limit(400))),
      getDocs(query(collection(db, 'stores', uid, 'cashDrawers'), where('ownerId', '==', uid), limit(50))),
    ]);

    return {
      profile: {
        name: typeof sd.name === 'string' ? sd.name : 'WARUNG FOSMECH',
        type: sd.type ?? 'retail',
        address: typeof sd.address === 'string' ? sd.address : '',
        phone: typeof sd.phone === 'string' ? sd.phone : '',
        taxRate: typeof sd.taxRate === 'number' ? sd.taxRate : 0,
        receiptFooter: typeof sd.receiptFooter === 'string' ? sd.receiptFooter : '',
        logoUrl: typeof sd.logoUrl === 'string' ? sd.logoUrl : undefined,
      },
      products: prodSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          sku: String(d.sku ?? ''),
          name: String(d.name ?? ''),
          category: String(d.category ?? ''),
          price: Number(d.price ?? 0),
          cost: Number(d.cost ?? 0),
          stock: Number(d.stock ?? 0),
          initialStock: typeof d.initialStock === 'number' ? d.initialStock : undefined,
          minStock: Number(d.minStock ?? 0),
          unit: String(d.unit ?? 'pcs'),
          trackStock: Boolean(d.trackStock),
          flexiblePrice: typeof d.flexiblePrice === 'boolean' ? d.flexiblePrice : undefined,
          imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
        };
      }),
      customers: custSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          phone: String(d.phone ?? ''),
          email: String(d.email ?? ''),
          notes: String(d.notes ?? ''),
          createdAt: timestampToIso(d.customerSince ?? d.createdAt),
        };
      }),
      sales: saleSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          createdAt: timestampToIso(d.transactionAt ?? d.createdAt),
          items: Array.isArray(d.items) ? (d.items as SaleItem[]) : [],
          subtotal: Number(d.subtotal ?? 0),
          discount: Number(d.discount ?? 0),
          tax: Number(d.tax ?? 0),
          total: Number(d.total ?? 0),
          totalCost: Number(d.totalCost ?? 0),
          paymentMethod: d.paymentMethod,
          amountPaid: Number(d.amountPaid ?? 0),
          change: Number(d.change ?? 0),
          customerId: typeof d.customerId === 'string' ? d.customerId : null,
          customerName: String(d.customerName ?? 'Pelanggan Umum'),
          customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : undefined,
          notes: String(d.notes ?? ''),
        };
      }),
      cashflow: cfSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          date: timestampToIso(d.date ?? d.createdAt),
          type: d.type === 'expense' ? 'expense' : 'income',
          category: String(d.category ?? ''),
          description: String(d.description ?? ''),
          amount: Number(d.amount ?? 0),
          paymentMethod: d.paymentMethod,
          wallet: typeof d.wallet === 'string' ? d.wallet : undefined,
          referenceId: typeof d.referenceId === 'string' ? d.referenceId : undefined,
        };
      }),
      cashDrawers: drawerSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          description: String(d.description ?? ''),
          counts: toNumericCounts(d.counts),
          updatedAt: timestampToIso(d.updatedAt),
        };
      }),
    };
  } catch {
    return null;
  }
}

export async function initializeSharedWorkspace(
  workspaceId: string,
  actor: WorkspaceActor,
  initialState: BusinessState
): Promise<void> {
  const joinCode = generateJoinCode(8);
  const ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [
    {
      ref: doc(db, 'workspaces', workspaceId),
      data: buildWorkspaceCreateDoc(workspaceId, actor, initialState.profile, joinCode, true),
      kind: 'set',
    },
    {
      ref: doc(db, 'workspaceDirectory', workspaceId),
      data: {
        workspaceId,
        name: initialState.profile.name.trim().slice(0, 120) || 'WARUNG FOSMECH',
        initialized: true,
        updatedAt: serverTimestamp(),
      },
      kind: 'set',
    },
    {
      ref: doc(db, 'workspaces', workspaceId, 'members', actor.uid),
      data: {
        workspaceId,
        uid: actor.uid,
        email: actor.email.trim().toLowerCase().slice(0, 120),
        displayName: actorLabel(actor),
        role: 'admin',
        joinedVia: 'owner',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      kind: 'set',
    },
  ];

  for (const p of initialState.products) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'products', toSafeDocId(p.id)),
      data: buildWorkspaceProductCreateDoc(workspaceId, actor, p),
      kind: 'set',
    });
  }
  for (const c of initialState.customers) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'customers', toSafeDocId(c.id)),
      data: buildWorkspaceCustomerCreateDoc(workspaceId, actor, c),
      kind: 'set',
    });
  }
  for (const s of initialState.sales) {
    if (s.items.length === 0) continue;
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'sales', toSafeDocId(s.id)),
      data: buildWorkspaceSaleCreateDoc(workspaceId, actor, s),
      kind: 'set',
    });
  }
  for (const cf of initialState.cashflow) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashflow', toSafeDocId(cf.id)),
      data: buildWorkspaceCashflowCreateDoc(workspaceId, actor, cf),
      kind: 'set',
    });
  }
  for (const drawer of initialState.cashDrawers) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashDrawers', toSafeDocId(drawer.id)),
      data: buildWorkspaceCashDrawerCreateDoc(workspaceId, actor, drawer),
      kind: 'set',
    });
  }

  await commitBatchedWrites(ops, `workspaces/${workspaceId}`);
}

export async function ensureBootstrappedAdminMember(
  workspaceId: string,
  actor: WorkspaceActor
): Promise<void> {
  const memberPath = `workspaces/${workspaceId}/members/${actor.uid}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', actor.uid), {
      workspaceId,
      uid: actor.uid,
      email: actor.email.trim().toLowerCase().slice(0, 120),
      displayName: actorLabel(actor),
      role: 'admin',
      joinedVia: 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, memberPath);
  }
}

export async function ensureDirectoryExists(
  workspaceId: string,
  storeName: string
): Promise<void> {
  const path = `workspaceDirectory/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaceDirectory', workspaceId));
    if (!snap.exists()) {
      await setDoc(doc(db, 'workspaceDirectory', workspaceId), {
        workspaceId,
        name: storeName.trim().slice(0, 120) || 'WARUNG FOSMECH',
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function acceptInviteToWorkspace(
  workspaceId: string,
  actor: WorkspaceActor,
  invite: WorkspaceInvite
): Promise<void> {
  const memberPath = `workspaces/${workspaceId}/members/${actor.uid}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', actor.uid), {
      workspaceId,
      uid: actor.uid,
      email: actor.email.trim().toLowerCase().slice(0, 120),
      displayName: actorLabel(actor),
      role: invite.role,
      joinedVia: 'invite',
      inviteId: invite.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, memberPath);
  }

  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'invites', invite.id));
  } catch {
    // Non-fatal if invite was already removed
  }
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', actor.uid));
  } catch {
    // Non-fatal if no join request existed
  }
}

export async function joinWorkspaceWithCode(
  workspaceId: string,
  actor: WorkspaceActor,
  code: string
): Promise<void> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const memberPath = `workspaces/${workspaceId}/members/${actor.uid}`;
  if (cleanCode.length < 4 || cleanCode.length > 32) {
    throw new Error('Kode gabung harus 4–32 karakter huruf atau angka.');
  }

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', actor.uid), {
      workspaceId,
      uid: actor.uid,
      email: actor.email.trim().toLowerCase().slice(0, 120),
      displayName: actorLabel(actor),
      role: 'staff',
      joinedVia: 'code',
      joinCode: cleanCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, memberPath);
  }

  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', actor.uid));
  } catch {
    // Non-fatal if no join request existed
  }
}

export async function submitJoinRequest(
  workspaceId: string,
  actor: WorkspaceActor
): Promise<void> {
  const reqPath = `workspaces/${workspaceId}/joinRequests/${actor.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', actor.uid));
    if (existingSnap.exists()) {
      const status = existingSnap.data().status;
      if (status === 'pending') return;
      await updateDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', actor.uid), {
        displayName: actorLabel(actor),
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', actor.uid), {
        workspaceId,
        uid: actor.uid,
        email: actor.email.trim().toLowerCase().slice(0, 120),
        displayName: actorLabel(actor),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, reqPath);
  }
}

export async function inviteMemberByEmail(
  workspaceId: string,
  adminUid: string,
  email: string,
  role: WorkspaceRole
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const inviteId = emailToInviteId(cleanEmail);
  const path = `workspaces/${workspaceId}/invites/${inviteId}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'invites', inviteId), {
      workspaceId,
      email: cleanEmail.slice(0, 120),
      role,
      invitedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeInvite(workspaceId: string, inviteId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function approveJoinRequest(
  workspaceId: string,
  req: WorkspaceJoinRequest,
  role: WorkspaceRole
): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${req.uid}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'workspaces', workspaceId, 'members', req.uid), {
    workspaceId,
    uid: req.uid,
    email: req.email.trim().toLowerCase().slice(0, 120),
    displayName: req.displayName.trim().slice(0, 120) || req.email,
    role,
    joinedVia: 'approved',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'workspaces', workspaceId, 'joinRequests', req.uid), {
    status: 'approved',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function rejectJoinRequest(workspaceId: string, requestUid: string): Promise<void> {
  const path = `workspaces/${workspaceId}/joinRequests/${requestUid}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'joinRequests', requestUid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(
  workspaceId: string,
  memberUid: string,
  role: WorkspaceRole
): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeWorkspaceMember(
  workspaceId: string,
  memberUid: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateWorkspaceJoinSettings(
  workspaceId: string,
  actor: WorkspaceActor,
  settings: { joinCode?: string; joinCodeEnabled?: boolean }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  const payload: DocumentData = {
    updatedBy: actor.uid,
    updatedByName: actorLabel(actor),
    updatedAt: serverTimestamp(),
  };
  if (settings.joinCode !== undefined) {
    const clean = settings.joinCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 4 || clean.length > 32) {
      throw new Error('Kode gabung harus 4–32 karakter huruf atau angka.');
    }
    payload.joinCode = clean;
  }
  if (settings.joinCodeEnabled !== undefined) {
    payload.joinCodeEnabled = settings.joinCodeEnabled;
  }
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function replaceWorkspaceDataInFirestore(
  workspaceId: string,
  actor: WorkspaceActor,
  nextState: BusinessState
): Promise<void> {
  const subcollections = ['products', 'customers', 'sales', 'cashflow', 'cashDrawers'] as const;
  const deleteOps: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [];

  for (const sub of subcollections) {
    const path = `workspaces/${workspaceId}/${sub}`;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'workspaces', workspaceId, sub),
          where('workspaceId', '==', workspaceId),
          limit(500)
        )
      );
      snap.forEach((docSnap) => {
        deleteOps.push({ ref: docSnap.ref, data: null, kind: 'delete' });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }

  if (deleteOps.length > 0) {
    await commitBatchedWrites(deleteOps, `workspaces/${workspaceId}`);
  }

  await syncUpdateProfile(workspaceId, actor, {
    ...nextState.profile,
    logoUrl: nextState.profile.logoUrl ?? '',
  });

  const createOps: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [];
  for (const p of nextState.products) {
    createOps.push({
      ref: doc(db, 'workspaces', workspaceId, 'products', toSafeDocId(p.id)),
      data: buildWorkspaceProductCreateDoc(workspaceId, actor, p),
      kind: 'set',
    });
  }
  for (const c of nextState.customers) {
    createOps.push({
      ref: doc(db, 'workspaces', workspaceId, 'customers', toSafeDocId(c.id)),
      data: buildWorkspaceCustomerCreateDoc(workspaceId, actor, c),
      kind: 'set',
    });
  }
  for (const s of nextState.sales) {
    if (s.items.length === 0) continue;
    createOps.push({
      ref: doc(db, 'workspaces', workspaceId, 'sales', toSafeDocId(s.id)),
      data: buildWorkspaceSaleCreateDoc(workspaceId, actor, s),
      kind: 'set',
    });
  }
  for (const cf of nextState.cashflow) {
    createOps.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashflow', toSafeDocId(cf.id)),
      data: buildWorkspaceCashflowCreateDoc(workspaceId, actor, cf),
      kind: 'set',
    });
  }
  for (const drawer of nextState.cashDrawers) {
    createOps.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashDrawers', toSafeDocId(drawer.id)),
      data: buildWorkspaceCashDrawerCreateDoc(workspaceId, actor, drawer),
      kind: 'set',
    });
  }

  if (createOps.length > 0) {
    await commitBatchedWrites(createOps, `workspaces/${workspaceId}`);
  }
}

export async function mergeStateIntoWorkspace(
  workspaceId: string,
  actor: WorkspaceActor,
  sourceState: BusinessState
): Promise<void> {
  const ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData | null; kind: 'set' | 'delete' }> = [];
  for (const p of sourceState.products) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'products', toSafeDocId(p.id)),
      data: buildWorkspaceProductCreateDoc(workspaceId, actor, p),
      kind: 'set',
    });
  }
  for (const c of sourceState.customers) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'customers', toSafeDocId(c.id)),
      data: buildWorkspaceCustomerCreateDoc(workspaceId, actor, c),
      kind: 'set',
    });
  }
  for (const s of sourceState.sales) {
    if (s.items.length === 0) continue;
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'sales', toSafeDocId(s.id)),
      data: buildWorkspaceSaleCreateDoc(workspaceId, actor, s),
      kind: 'set',
    });
  }
  for (const cf of sourceState.cashflow) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashflow', toSafeDocId(cf.id)),
      data: buildWorkspaceCashflowCreateDoc(workspaceId, actor, cf),
      kind: 'set',
    });
  }
  for (const drawer of sourceState.cashDrawers) {
    ops.push({
      ref: doc(db, 'workspaces', workspaceId, 'cashDrawers', toSafeDocId(drawer.id)),
      data: buildWorkspaceCashDrawerCreateDoc(workspaceId, actor, drawer),
      kind: 'set',
    });
  }
  if (ops.length > 0) {
    await commitBatchedWrites(ops, `workspaces/${workspaceId}`);
  }
}

export async function syncUpdateProfile(
  workspaceId: string,
  actor: WorkspaceActor,
  updates: Partial<BusinessProfile>
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', workspaceId), buildWorkspaceProfileUpdateDoc(actor, updates));
    if (updates.name !== undefined) {
      batch.update(doc(db, 'workspaceDirectory', workspaceId), {
        name: updates.name.trim().slice(0, 120) || 'WARUNG FOSMECH',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAddProduct(
  workspaceId: string,
  actor: WorkspaceActor,
  product: Product
): Promise<void> {
  const id = toSafeDocId(product.id);
  const path = `workspaces/${workspaceId}/products/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'products', id),
      buildWorkspaceProductCreateDoc(workspaceId, actor, product)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateProduct(
  workspaceId: string,
  actor: WorkspaceActor,
  productId: string,
  updates: Partial<Product>
): Promise<void> {
  const id = toSafeDocId(productId);
  const path = `workspaces/${workspaceId}/products/${id}`;
  try {
    await updateDoc(
      doc(db, 'workspaces', workspaceId, 'products', id),
      buildWorkspaceProductUpdateDoc(actor, updates)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAdjustProductStock(
  workspaceId: string,
  actor: WorkspaceActor,
  productId: string,
  delta: number
): Promise<void> {
  const id = toSafeDocId(productId);
  const path = `workspaces/${workspaceId}/products/${id}`;
  const productRef = doc(db, 'workspaces', workspaceId, 'products', id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (!data.trackStock) return;
      const currentStock = Math.max(0, Number(data.stock) || 0);
      const nextStock = Math.max(0, currentStock + delta);
      tx.update(productRef, {
        stock: nextStock,
        updatedBy: actor.uid,
        updatedByName: actorLabel(actor),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteProduct(workspaceId: string, productId: string): Promise<void> {
  const id = toSafeDocId(productId);
  const path = `workspaces/${workspaceId}/products/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'products', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAddCustomer(
  workspaceId: string,
  actor: WorkspaceActor,
  customer: Customer
): Promise<void> {
  const id = toSafeDocId(customer.id);
  const path = `workspaces/${workspaceId}/customers/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'customers', id),
      buildWorkspaceCustomerCreateDoc(workspaceId, actor, customer)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateCustomer(
  workspaceId: string,
  actor: WorkspaceActor,
  customerId: string,
  updates: Partial<Customer>
): Promise<void> {
  const id = toSafeDocId(customerId);
  const path = `workspaces/${workspaceId}/customers/${id}`;
  try {
    await updateDoc(
      doc(db, 'workspaces', workspaceId, 'customers', id),
      buildWorkspaceCustomerUpdateDoc(actor, updates)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteCustomer(workspaceId: string, customerId: string): Promise<void> {
  const id = toSafeDocId(customerId);
  const path = `workspaces/${workspaceId}/customers/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncCreateSaleBundle(
  workspaceId: string,
  actor: WorkspaceActor,
  sale: SaleTransaction,
  cashEntry: CashflowEntry,
  soldQtyUpdates: Array<{ productId: string; soldQty: number }>,
  customerPhoneBackfill?: { customerId: string; phone: string }
): Promise<void> {
  const saleId = toSafeDocId(sale.id);
  const cfId = toSafeDocId(cashEntry.id);
  const path = `workspaces/${workspaceId}/sales/${saleId}`;

  try {
    await runTransaction(db, async (tx) => {
      const productRefs = soldQtyUpdates.map((u) => ({
        ref: doc(db, 'workspaces', workspaceId, 'products', toSafeDocId(u.productId)),
        soldQty: u.soldQty,
      }));

      const productSnaps = await Promise.all(productRefs.map((entry) => tx.get(entry.ref)));

      let customerRef: ReturnType<typeof doc> | null = null;
      let shouldUpdateCustomer = false;
      if (customerPhoneBackfill) {
        customerRef = doc(
          db,
          'workspaces',
          workspaceId,
          'customers',
          toSafeDocId(customerPhoneBackfill.customerId)
        );
        const custSnap = await tx.get(customerRef);
        shouldUpdateCustomer = custSnap.exists();
      }

      tx.set(
        doc(db, 'workspaces', workspaceId, 'sales', saleId),
        buildWorkspaceSaleCreateDoc(workspaceId, actor, sale)
      );
      tx.set(
        doc(db, 'workspaces', workspaceId, 'cashflow', cfId),
        buildWorkspaceCashflowCreateDoc(workspaceId, actor, cashEntry)
      );

      for (let i = 0; i < productRefs.length; i += 1) {
        const snap = productSnaps[i];
        if (!snap.exists()) continue;
        const data = snap.data();
        if (!data.trackStock) continue;
        const currentStock = Math.max(0, Number(data.stock) || 0);
        const nextStock = Math.max(0, currentStock - productRefs[i].soldQty);
        tx.update(productRefs[i].ref, {
          stock: nextStock,
          updatedBy: actor.uid,
          updatedByName: actorLabel(actor),
          updatedAt: serverTimestamp(),
        });
      }

      if (shouldUpdateCustomer && customerRef && customerPhoneBackfill) {
        tx.update(customerRef, {
          phone: customerPhoneBackfill.phone.trim().slice(0, 40),
          updatedBy: actor.uid,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncAddCashflow(
  workspaceId: string,
  actor: WorkspaceActor,
  entry: CashflowEntry
): Promise<void> {
  const id = toSafeDocId(entry.id);
  const path = `workspaces/${workspaceId}/cashflow/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'cashflow', id),
      buildWorkspaceCashflowCreateDoc(workspaceId, actor, entry)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncDeleteCashflow(workspaceId: string, entryId: string): Promise<void> {
  const id = toSafeDocId(entryId);
  const path = `workspaces/${workspaceId}/cashflow/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'cashflow', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAddCashDrawer(
  workspaceId: string,
  actor: WorkspaceActor,
  drawer: CashDrawerAccount
): Promise<void> {
  const id = toSafeDocId(drawer.id);
  const path = `workspaces/${workspaceId}/cashDrawers/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'cashDrawers', id),
      buildWorkspaceCashDrawerCreateDoc(workspaceId, actor, drawer)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateCashDrawerDenomination(
  workspaceId: string,
  actor: WorkspaceActor,
  drawerId: string,
  updates: Array<{ denomination: number; count: number }>
): Promise<void> {
  const id = toSafeDocId(drawerId);
  const path = `workspaces/${workspaceId}/cashDrawers/${id}`;
  const payload: DocumentData = {
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  };
  for (const item of updates) {
    payload[`counts.${item.denomination}`] = Math.max(0, Math.floor(Number(item.count) || 0));
  }
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'cashDrawers', id), payload);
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
  MEMBERS: 100,
  INVITES: 100,
  JOIN_REQUESTS: 100,
};

export { limit };
