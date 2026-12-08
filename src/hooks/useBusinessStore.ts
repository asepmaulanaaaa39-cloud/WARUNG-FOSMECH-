import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import {
  createEmptyState,
  createPresetState,
} from '../data/presets';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  checkStoreExists,
  FIRESTORE_LIMITS,
  replaceStoreInFirestore,
  seedStoreToFirestore,
  syncAddCashDrawer,
  syncAddCashflow,
  syncAddCustomer,
  syncAddProduct,
  syncCreateSaleBundle,
  syncDeleteCashflow,
  syncDeleteCustomer,
  syncDeleteProduct,
  syncUpdateCashDrawerCounts,
  syncUpdateCustomer,
  syncUpdateProduct,
  syncUpdateProfile,
  timestampToIso,
  toNumericCounts,
} from '../services/firestoreSync';
import type {
  BusinessProfile,
  BusinessState,
  BusinessType,
  CashDrawerAccount,
  CashflowEntry,
  Customer,
  PaymentMethod,
  Product,
  SaleItem,
  SaleTransaction,
} from '../types/business';

const STORAGE_KEY = 'warung_fosmech_v1';
const LEGACY_STORAGE_KEY = 'niagakit_am93_photos_v6';
const CLOUD_RESET_FLAG_KEY = 'warung_fosmech_cloud_reset_v1';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

function loadInitialState(): BusinessState {
  try {
    if (localStorage.getItem(LEGACY_STORAGE_KEY) !== null) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.setItem(CLOUD_RESET_FLAG_KEY, 'pending');
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BusinessState;
      if (parsed && parsed.profile && Array.isArray(parsed.products)) {
        return {
          ...parsed,
          cashDrawers: Array.isArray(parsed.cashDrawers) ? parsed.cashDrawers : [],
        };
      }
    }
  } catch {
    // Fallback to clean WARUNG FOSMECH empty state
  }
  return createEmptyState('WARUNG FOSMECH', 'retail');
}

export function useBusinessStore() {
  const { user, authReady } = useFirebaseAuth();
  const [state, setState] = useState<BusinessState>(loadInitialState);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [syncError, setSyncError] = useState<string>('');
  const [syncNonce, setSyncNonce] = useState(0);

  const latestStateRef = useRef<BusinessState>(state);
  latestStateRef.current = state;

  const drawerTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const latestDrawerCountsRef = useRef<Map<string, Record<number, number>>>(new Map());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted storage modes
    }
  }, [state]);

  useEffect(() => {
    const timers = drawerTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const reportAsyncSyncError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    setSyncStatus('error');
    if (
      message.includes('Missing or insufficient permissions') ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('permission-denied')
    ) {
      setSyncError(
        'Akses sinkronisasi cloud ditolak. Data lokal Anda tetap aman—coba sinkron ulang atau masuk ulang dengan Google.'
      );
      return;
    }
    if (message.includes('Quota exceeded')) {
      setSyncError(
        'Kuota harian Firestore tercapai. Data tetap tersimpan lokal dan kuota direset besok.'
      );
      return;
    }
    setSyncError('Sinkronisasi cloud tertunda. Perubahan tetap tersimpan di perangkat.');
  }, []);

  const retrySync = useCallback(() => {
    setSyncNonce((n) => n + 1);
  }, []);

  // Firestore real-time synchronization (gated strictly on authReady & authenticated user)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setSyncStatus('local');
      setSyncError('');
      return;
    }

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];

    const startSync = async () => {
      setSyncStatus('syncing');
      setSyncError('');

      try {
        const exists = await checkStoreExists(uid);
        if (cancelled) return;

        let pendingCloudReset = false;
        try {
          pendingCloudReset = localStorage.getItem(CLOUD_RESET_FLAG_KEY) === 'pending';
        } catch {
          pendingCloudReset = false;
        }

        if (!exists) {
          await seedStoreToFirestore(uid, latestStateRef.current);
          try {
            localStorage.setItem(CLOUD_RESET_FLAG_KEY, 'done');
          } catch {
            // Ignore storage errors
          }
        } else if (pendingCloudReset) {
          const freshState = createEmptyState('WARUNG FOSMECH', 'retail');
          await replaceStoreInFirestore(uid, freshState);
          if (cancelled) return;
          setState(freshState);
          try {
            localStorage.setItem(CLOUD_RESET_FLAG_KEY, 'done');
          } catch {
            // Ignore storage errors
          }
        }
        if (cancelled) return;

        let hasListenerError = false;

        const onListenerError = (op: OperationType, path: string) => (err: unknown) => {
          hasListenerError = true;
          try {
            handleFirestoreError(err, op, path);
          } catch (wrapped) {
            if (!cancelled) {
              reportAsyncSyncError(wrapped);
            }
          }
        };

        unsubscribers.push(
          onSnapshot(
            doc(db, 'stores', uid),
            (snap) => {
              if (!snap.exists()) return;
              const d = snap.data();
              setState((prev) => ({
                ...prev,
                profile: {
                  name: typeof d.name === 'string' ? d.name : prev.profile.name,
                  type: d.type ?? prev.profile.type,
                  address: typeof d.address === 'string' ? d.address : '',
                  phone: typeof d.phone === 'string' ? d.phone : '',
                  taxRate: typeof d.taxRate === 'number' ? d.taxRate : 0,
                  receiptFooter: typeof d.receiptFooter === 'string' ? d.receiptFooter : '',
                  logoUrl: typeof d.logoUrl === 'string' ? d.logoUrl : prev.profile.logoUrl,
                },
              }));
              if (!hasListenerError) {
                setSyncStatus('synced');
              }
            },
            onListenerError(OperationType.GET, `stores/${uid}`)
          )
        );

        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'stores', uid, 'products'),
              where('ownerId', '==', uid),
              limit(FIRESTORE_LIMITS.PRODUCTS)
            ),
            (snap) => {
              const products: Product[] = snap.docs.map((docSnap) => {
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
              });
              setState((prev) => ({ ...prev, products }));
              if (!hasListenerError) {
                setSyncStatus('synced');
              }
            },
            onListenerError(OperationType.LIST, `stores/${uid}/products`)
          )
        );

        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'stores', uid, 'customers'),
              where('ownerId', '==', uid),
              limit(FIRESTORE_LIMITS.CUSTOMERS)
            ),
            (snap) => {
              const customers: Customer[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    name: String(d.name ?? ''),
                    phone: String(d.phone ?? ''),
                    email: String(d.email ?? ''),
                    notes: String(d.notes ?? ''),
                    createdAt: timestampToIso(d.customerSince ?? d.createdAt),
                  };
                })
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              setState((prev) => ({ ...prev, customers }));
            },
            onListenerError(OperationType.LIST, `stores/${uid}/customers`)
          )
        );

        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'stores', uid, 'sales'),
              where('ownerId', '==', uid),
              limit(FIRESTORE_LIMITS.SALES)
            ),
            (snap) => {
              const sales: SaleTransaction[] = snap.docs
                .map((docSnap) => {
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
                    paymentMethod: d.paymentMethod as PaymentMethod,
                    amountPaid: Number(d.amountPaid ?? 0),
                    change: Number(d.change ?? 0),
                    customerId: typeof d.customerId === 'string' ? d.customerId : null,
                    customerName: String(d.customerName ?? 'Pelanggan Umum'),
                    customerPhone: typeof d.customerPhone === 'string' ? d.customerPhone : undefined,
                    notes: String(d.notes ?? ''),
                  };
                })
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              setState((prev) => ({ ...prev, sales }));
            },
            onListenerError(OperationType.LIST, `stores/${uid}/sales`)
          )
        );

        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'stores', uid, 'cashflow'),
              where('ownerId', '==', uid),
              limit(FIRESTORE_LIMITS.CASHFLOW)
            ),
            (snap) => {
              const cashflow: CashflowEntry[] = snap.docs
                .map((docSnap): CashflowEntry => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    date: timestampToIso(d.date ?? d.createdAt),
                    type: d.type === 'expense' ? 'expense' : 'income',
                    category: String(d.category ?? ''),
                    description: String(d.description ?? ''),
                    amount: Number(d.amount ?? 0),
                    paymentMethod: d.paymentMethod as CashflowEntry['paymentMethod'],
                    wallet: typeof d.wallet === 'string' ? d.wallet : undefined,
                    referenceId: typeof d.referenceId === 'string' ? d.referenceId : undefined,
                  };
                })
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
              setState((prev) => ({ ...prev, cashflow }));
            },
            onListenerError(OperationType.LIST, `stores/${uid}/cashflow`)
          )
        );

        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'stores', uid, 'cashDrawers'),
              where('ownerId', '==', uid),
              limit(FIRESTORE_LIMITS.CASH_DRAWERS)
            ),
            (snap) => {
              const cashDrawers: CashDrawerAccount[] = snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  name: String(d.name ?? ''),
                  description: String(d.description ?? ''),
                  counts: toNumericCounts(d.counts),
                  updatedAt: timestampToIso(d.updatedAt),
                };
              });
              setState((prev) => ({ ...prev, cashDrawers }));
            },
            onListenerError(OperationType.LIST, `stores/${uid}/cashDrawers`)
          )
        );
      } catch (err) {
        if (!cancelled) {
          reportAsyncSyncError(err);
        }
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      for (const unsub of unsubscribers) {
        unsub();
      }
    };
  }, [authReady, uid, syncNonce, reportAsyncSyncError]);

  const updateProfile = useCallback(
    (updates: Partial<BusinessProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...updates },
      }));
      if (uid) {
        void syncUpdateProfile(uid, updates).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const addProduct = useCallback(
    (product: Omit<Product, 'id'>) => {
      const newProduct: Product = {
        ...product,
        id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
      if (uid) {
        void syncAddProduct(uid, newProduct).catch(reportAsyncSyncError);
      }
      return newProduct;
    },
    [uid, reportAsyncSyncError]
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Product>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      }));
      if (uid) {
        void syncUpdateProduct(uid, id, updates).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      if (uid) {
        void syncDeleteProduct(uid, id).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      const existingProd = latestStateRef.current.products.find((p) => p.id === id);
      const nextStock =
        existingProd && existingProd.trackStock ? Math.max(0, existingProd.stock + delta) : null;

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id && p.trackStock
            ? { ...p, stock: Math.max(0, p.stock + delta) }
            : p
        ),
      }));
      if (uid && nextStock !== null) {
        void syncUpdateProduct(uid, id, { stock: nextStock }).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const addCustomer = useCallback(
    (customer: Omit<Customer, 'id' | 'createdAt'>) => {
      const newCustomer: Customer = {
        ...customer,
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customers: [newCustomer, ...prev.customers],
      }));
      if (uid) {
        void syncAddCustomer(uid, newCustomer).catch(reportAsyncSyncError);
      }
      return newCustomer;
    },
    [uid, reportAsyncSyncError]
  );

  const updateCustomer = useCallback(
    (id: string, updates: Partial<Customer>) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      if (uid) {
        void syncUpdateCustomer(uid, id, updates).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
      }));
      if (uid) {
        void syncDeleteCustomer(uid, id).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const createSale = useCallback(
    (payload: {
      items: SaleItem[];
      discount: number;
      tax: number;
      paymentMethod: PaymentMethod;
      amountPaid: number;
      customerId: string | null;
      customerName: string;
      customerPhone?: string;
      notes: string;
    }): SaleTransaction => {
      const subtotal = payload.items.reduce((sum, item) => sum + item.price * item.qty, 0);
      const totalCost = payload.items.reduce((sum, item) => sum + item.cost * item.qty, 0);
      const total = Math.max(0, subtotal - payload.discount + payload.tax);
      const change = Math.max(0, payload.amountPaid - total);
      const trxId = `TRX-${String(Date.now()).slice(-5)}-${Math.random().toString(36).slice(2, 4)}`;
      const nowIso = new Date().toISOString();
      const trimmedPhone = payload.customerPhone?.trim() || '';

      const transaction: SaleTransaction = {
        id: trxId,
        createdAt: nowIso,
        items: payload.items,
        subtotal,
        discount: payload.discount,
        tax: payload.tax,
        total,
        totalCost,
        paymentMethod: payload.paymentMethod,
        amountPaid: payload.amountPaid,
        change,
        customerId: payload.customerId,
        customerName: payload.customerName || 'Pelanggan Umum',
        customerPhone: trimmedPhone || undefined,
        notes: payload.notes,
      };

      const cashEntry: CashflowEntry = {
        id: `CF-${trxId}`,
        date: nowIso,
        type: 'income',
        category: 'Penjualan',
        description: `Penjualan ${trxId} (${transaction.customerName})`,
        amount: total,
        paymentMethod: payload.paymentMethod,
        referenceId: trxId,
      };

      const qtyMap = new Map<string, number>();
      for (const item of payload.items) {
        qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.qty);
      }

      const currentSnap = latestStateRef.current;
      const stockUpdates: Array<{ productId: string; nextStock: number }> = [];
      for (const p of currentSnap.products) {
        const soldQty = qtyMap.get(p.id);
        if (soldQty && p.trackStock) {
          stockUpdates.push({ productId: p.id, nextStock: Math.max(0, p.stock - soldQty) });
        }
      }

      const matchedCustomer = payload.customerId
        ? currentSnap.customers.find((c) => c.id === payload.customerId)
        : undefined;
      const customerPhoneBackfill =
        matchedCustomer && !matchedCustomer.phone && trimmedPhone
          ? { customerId: matchedCustomer.id, phone: trimmedPhone }
          : undefined;

      setState((prev) => {
        const updatedProducts = prev.products.map((p) => {
          const soldQty = qtyMap.get(p.id);
          if (soldQty && p.trackStock) {
            return { ...p, stock: Math.max(0, p.stock - soldQty) };
          }
          return p;
        });

        const updatedCustomers =
          payload.customerId && trimmedPhone
            ? prev.customers.map((c) =>
                c.id === payload.customerId && !c.phone ? { ...c, phone: trimmedPhone } : c
              )
            : prev.customers;

        return {
          ...prev,
          products: updatedProducts,
          customers: updatedCustomers,
          sales: [transaction, ...prev.sales],
          cashflow: [cashEntry, ...prev.cashflow],
        };
      });

      if (uid) {
        void syncCreateSaleBundle(
          uid,
          transaction,
          cashEntry,
          stockUpdates,
          customerPhoneBackfill
        ).catch(reportAsyncSyncError);
      }

      return transaction;
    },
    [uid, reportAsyncSyncError]
  );

  const addCashflowEntry = useCallback(
    (entry: Omit<CashflowEntry, 'id'>) => {
      const newEntry: CashflowEntry = {
        ...entry,
        id: `CF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      setState((prev) => ({
        ...prev,
        cashflow: [newEntry, ...prev.cashflow],
      }));
      if (uid) {
        void syncAddCashflow(uid, newEntry).catch(reportAsyncSyncError);
      }
      return newEntry;
    },
    [uid, reportAsyncSyncError]
  );

  const deleteCashflowEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        cashflow: prev.cashflow.filter((e) => e.id !== id),
      }));
      if (uid) {
        void syncDeleteCashflow(uid, id).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const updateDrawerDenomination = useCallback(
    (drawerId: string, denomination: number, count: number) => {
      const safeCount = Math.max(0, Math.floor(count) || 0);
      const targetDrawer = latestStateRef.current.cashDrawers.find((d) => d.id === drawerId);
      const nextCounts = { ...(targetDrawer?.counts ?? {}), [denomination]: safeCount };

      setState((prev) => ({
        ...prev,
        cashDrawers: prev.cashDrawers.map((drawer) =>
          drawer.id === drawerId
            ? {
                ...drawer,
                counts: { ...drawer.counts, [denomination]: safeCount },
                updatedAt: new Date().toISOString(),
              }
            : drawer
        ),
      }));

      if (uid) {
        latestDrawerCountsRef.current.set(drawerId, nextCounts);
        const existingTimer = drawerTimersRef.current.get(drawerId);
        if (existingTimer) {
          clearTimeout(existingTimer);
        }
        const timer = setTimeout(() => {
          drawerTimersRef.current.delete(drawerId);
          const pendingCounts = latestDrawerCountsRef.current.get(drawerId);
          if (pendingCounts) {
            void syncUpdateCashDrawerCounts(uid, drawerId, pendingCounts).catch(
              reportAsyncSyncError
            );
          }
        }, 850);
        drawerTimersRef.current.set(drawerId, timer);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const addCashDrawer = useCallback(
    (name: string, description: string) => {
      const newDrawer: CashDrawerAccount = {
        id: `drawer-${Date.now()}`,
        name: name.trim(),
        description: description.trim(),
        counts: { 100000: 0, 50000: 0, 20000: 0, 10000: 0, 5000: 0, 2000: 0, 1000: 0, 500: 0 },
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        cashDrawers: [...prev.cashDrawers, newDrawer],
      }));
      if (uid) {
        void syncAddCashDrawer(uid, newDrawer).catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const switchPreset = useCallback(
    (type: BusinessType) => {
      const nextState = createPresetState(type);
      setState(nextState);
      if (uid) {
        setSyncStatus('syncing');
        void replaceStoreInFirestore(uid, nextState)
          .then(() => setSyncStatus('synced'))
          .catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  const clearAllData = useCallback(() => {
    const nextState = createEmptyState('WARUNG FOSMECH', 'retail');
    setState(nextState);
    if (uid) {
      setSyncStatus('syncing');
      void replaceStoreInFirestore(uid, nextState)
        .then(() => setSyncStatus('synced'))
        .catch(reportAsyncSyncError);
    }
  }, [uid, reportAsyncSyncError]);

  const importState = useCallback(
    (nextState: BusinessState) => {
      setState(nextState);
      if (uid) {
        setSyncStatus('syncing');
        void replaceStoreInFirestore(uid, nextState)
          .then(() => setSyncStatus('synced'))
          .catch(reportAsyncSyncError);
      }
    },
    [uid, reportAsyncSyncError]
  );

  return {
    state,
    syncStatus,
    syncError,
    retrySync,
    updateProfile,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    createSale,
    addCashflowEntry,
    deleteCashflowEntry,
    updateDrawerDenomination,
    addCashDrawer,
    switchPreset,
    clearAllData,
    importState,
  };
}
