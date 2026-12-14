import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import { createEmptyState, createPresetState } from '../data/presets';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  acceptInviteToWorkspace,
  approveJoinRequest,
  BOOTSTRAPPED_ADMIN_EMAIL,
  checkWorkspaceDirectory,
  checkWorkspaceExists,
  checkWorkspaceMembership,
  ensureBootstrappedAdminMember,
  ensureDirectoryExists,
  findInviteForEmail,
  FIRESTORE_LIMITS,
  generateJoinCode,
  initializeSharedWorkspace,
  inviteMemberByEmail,
  joinWorkspaceWithCode,
  mergeStateIntoWorkspace,
  readLegacyPersonalStore,
  rejectJoinRequest,
  removeInvite,
  removeWorkspaceMember,
  replaceWorkspaceDataInFirestore,
  SHARED_WORKSPACE_ID,
  submitJoinRequest,
  syncAddCashDrawer,
  syncAddCashflow,
  syncAddCustomer,
  syncAddProduct,
  syncAdjustProductStock,
  syncCreateSaleBundle,
  syncDeleteCashflow,
  syncDeleteCustomer,
  syncDeleteProduct,
  syncUpdateCashDrawerDenomination,
  syncUpdateCustomer,
  syncUpdateProduct,
  syncUpdateProfile,
  timestampToIso,
  toNumericCounts,
  updateMemberRole,
  updateWorkspaceJoinSettings,
  type WorkspaceActor,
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
  WorkspaceAccessPhase,
  WorkspaceInvite,
  WorkspaceJoinRequest,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTeamConfig,
} from '../types/business';

const STORAGE_KEY = 'warung_fosmech_v1';
const LEGACY_STORAGE_KEY = 'niagakit_am93_photos_v6';
const PENDING_JOIN_CODE_KEY = 'warung_fosmech_pending_join_code';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

function captureJoinCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('gabung') || url.searchParams.get('join') || '';
    const cleaned = param.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned) {
      sessionStorage.setItem(PENDING_JOIN_CODE_KEY, cleaned);
      url.searchParams.delete('gabung');
      url.searchParams.delete('join');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return cleaned;
    }
    return sessionStorage.getItem(PENDING_JOIN_CODE_KEY) || '';
  } catch {
    return '';
  }
}

function clearPendingJoinCode() {
  try {
    sessionStorage.removeItem(PENDING_JOIN_CODE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function hasAnyBusinessData(s: BusinessState): boolean {
  return (
    s.products.length > 0 ||
    s.sales.length > 0 ||
    s.customers.length > 0 ||
    s.cashflow.length > 0 ||
    s.cashDrawers.length > 0
  );
}

function loadInitialState(): BusinessState {
  try {
    if (localStorage.getItem(LEGACY_STORAGE_KEY) !== null) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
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

  const [accessPhase, setAccessPhase] = useState<WorkspaceAccessPhase>('local');
  const [memberRole, setMemberRole] = useState<WorkspaceRole | null>(null);
  const [teamConfig, setTeamConfig] = useState<WorkspaceTeamConfig | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [joinRequests, setJoinRequests] = useState<WorkspaceJoinRequest[]>([]);
  const [joinActionBusy, setJoinActionBusy] = useState(false);
  const [joinActionError, setJoinActionError] = useState('');

  const latestStateRef = useRef<BusinessState>(state);
  latestStateRef.current = state;

  const accessPhaseRef = useRef<WorkspaceAccessPhase>(accessPhase);
  accessPhaseRef.current = accessPhase;

  const drawerTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingDrawerDenomsRef = useRef<Map<string, Map<number, number>>>(new Map());

  const uid = user?.uid ?? null;
  const userEmail = (user?.email ?? '').trim().toLowerCase();
  const userDisplayName = (user?.displayName || user?.email?.split('@')[0] || 'Anggota').trim();

  const actor = useMemo<WorkspaceActor | null>(() => {
    if (!uid) return null;
    return {
      uid,
      email: userEmail,
      displayName: userDisplayName,
    };
  }, [uid, userEmail, userDisplayName]);

  const actorRef = useRef<WorkspaceActor | null>(actor);
  actorRef.current = actor;

  useEffect(() => {
    captureJoinCodeFromUrl();
  }, []);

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
    let opContext = '';
    try {
      const parsed = JSON.parse(message) as { operationType?: string; path?: string | null };
      if (parsed?.operationType && parsed?.path) {
        const parts = parsed.path.split('/');
        const target = parts.length >= 3 ? parts[2] : 'workspace';
        opContext = ` [${parsed.operationType}:${target}]`;
      }
    } catch {
      // Not JSON-wrapped error
    }

    setSyncStatus('error');
    if (
      message.includes('Missing or insufficient permissions') ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('permission-denied')
    ) {
      setSyncError(
        `Akses sinkronisasi tim ditolak${opContext}. Pastikan akun Anda masih aktif sebagai anggota tim atau coba sinkron ulang.`
      );
      return;
    }
    if (message.includes('Quota exceeded')) {
      setSyncError(
        'Kuota harian Firestore tercapai. Data tetap tersimpan lokal dan kuota direset besok.'
      );
      return;
    }
    setSyncError(`Sinkronisasi cloud tertunda${opContext}. Perubahan tetap tersimpan di perangkat.`);
  }, []);

  const retrySync = useCallback(() => {
    setSyncError('');
    setJoinActionError('');
    setSyncNonce((n) => n + 1);
  }, []);

  // Real-time shared workspace synchronization (gated strictly on authReady & authenticated user)
  useEffect(() => {
    if (!authReady || !uid || !userEmail) {
      setSyncStatus('local');
      setSyncError('');
      setAccessPhase('local');
      setMemberRole(null);
      setTeamConfig(null);
      setMembers([]);
      setInvites([]);
      setJoinRequests([]);
      return;
    }

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    const currentActor: WorkspaceActor = {
      uid,
      email: userEmail,
      displayName: userDisplayName,
    };

    const startSync = async () => {
      setSyncStatus('syncing');
      setSyncError('');
      setAccessPhase('checking');

      try {
        const isBootstrappedAdmin = userEmail === BOOTSTRAPPED_ADMIN_EMAIL;
        let membership = await checkWorkspaceMembership(SHARED_WORKSPACE_ID, uid);
        if (cancelled) return;

        let activeRole: WorkspaceRole | null = membership.role;

        if (isBootstrappedAdmin) {
          const exists = await checkWorkspaceExists(SHARED_WORKSPACE_ID);
          if (cancelled) return;

          if (!exists) {
            let initialSeed = latestStateRef.current;
            if (!hasAnyBusinessData(initialSeed)) {
              const legacy = await readLegacyPersonalStore(uid);
              if (legacy && hasAnyBusinessData(legacy)) {
                initialSeed = legacy;
                setState(legacy);
              }
            }
            await initializeSharedWorkspace(SHARED_WORKSPACE_ID, currentActor, initialSeed);
            if (cancelled) return;
          } else {
            await ensureDirectoryExists(
              SHARED_WORKSPACE_ID,
              latestStateRef.current.profile.name || 'WARUNG FOSMECH'
            );
            if (!membership.isMember) {
              await ensureBootstrappedAdminMember(SHARED_WORKSPACE_ID, currentActor);
            }
            if (cancelled) return;
          }
          activeRole = 'admin';
        } else if (!membership.isMember) {
          const dir = await checkWorkspaceDirectory(SHARED_WORKSPACE_ID);
          if (cancelled) return;

          if (!dir.initialized) {
            setAccessPhase('uninitialized');
            setSyncStatus('local');
            setMemberRole(null);

            unsubscribers.push(
              onSnapshot(
                doc(db, 'workspaceDirectory', SHARED_WORKSPACE_ID),
                (snap) => {
                  if (snap.exists() && snap.data().initialized && !cancelled) {
                    setSyncNonce((n) => n + 1);
                  }
                },
                () => {
                  // Ignore transient listener error while waiting for initialization
                }
              )
            );
            return;
          }

          const pendingCode = captureJoinCodeFromUrl();
          let joinedByCode = false;
          if (pendingCode) {
            try {
              await joinWorkspaceWithCode(SHARED_WORKSPACE_ID, currentActor, pendingCode);
              clearPendingJoinCode();
              joinedByCode = true;
              activeRole = 'staff';
            } catch {
              clearPendingJoinCode();
              setJoinActionError('Kode gabung dari tautan sudah tidak berlaku. Ajukan akses atau minta kode baru dari Admin.');
            }
          }

          if (!joinedByCode) {
            const invite = await findInviteForEmail(SHARED_WORKSPACE_ID, userEmail);
            if (cancelled) return;

            if (invite) {
              await acceptInviteToWorkspace(SHARED_WORKSPACE_ID, currentActor, invite);
              if (cancelled) return;
              activeRole = invite.role;
            } else {
              await submitJoinRequest(SHARED_WORKSPACE_ID, currentActor);
              if (cancelled) return;
              setAccessPhase('pending_approval');
              setSyncStatus('local');
              setMemberRole(null);

              unsubscribers.push(
                onSnapshot(
                  doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'members', uid),
                  (snap) => {
                    if (snap.exists() && !cancelled) {
                      setSyncNonce((n) => n + 1);
                    }
                  },
                  () => {
                    // Ignore transient listener error while pending
                  }
                )
              );
              return;
            }
          }
        }

        if (cancelled) return;

        const effectiveRole: WorkspaceRole = activeRole ?? 'staff';
        setAccessPhase('active');
        setMemberRole(effectiveRole);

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

        // 1. Shared Workspace Profile & Team Config
        unsubscribers.push(
          onSnapshot(
            doc(db, 'workspaces', SHARED_WORKSPACE_ID),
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
              setTeamConfig({
                joinCode: typeof d.joinCode === 'string' ? d.joinCode : '',
                joinCodeEnabled: Boolean(d.joinCodeEnabled),
                ownerId: String(d.ownerId ?? ''),
                updatedByName: typeof d.updatedByName === 'string' ? d.updatedByName : undefined,
              });
              if (!hasListenerError) {
                setSyncStatus('synced');
              }
            },
            onListenerError(OperationType.GET, `workspaces/${SHARED_WORKSPACE_ID}`)
          )
        );

        // 2. Shared Products
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'products'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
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
                  updatedByName: typeof d.updatedByName === 'string' ? d.updatedByName : undefined,
                };
              });
              setState((prev) => ({ ...prev, products }));
              if (!hasListenerError) {
                setSyncStatus('synced');
              }
            },
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/products`)
          )
        );

        // 3. Shared Customers
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'customers'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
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
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/customers`)
          )
        );

        // 4. Shared Sales
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'sales'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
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
                    createdByName: typeof d.createdByName === 'string' ? d.createdByName : undefined,
                  };
                })
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              setState((prev) => ({ ...prev, sales }));
            },
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/sales`)
          )
        );

        // 5. Shared Cashflow
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'cashflow'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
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
                    createdByName: typeof d.createdByName === 'string' ? d.createdByName : undefined,
                  };
                })
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
              setState((prev) => ({ ...prev, cashflow }));
            },
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/cashflow`)
          )
        );

        // 6. Shared Cash Drawers
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'cashDrawers'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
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
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/cashDrawers`)
          )
        );

        // 7. Team Members
        unsubscribers.push(
          onSnapshot(
            query(
              collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'members'),
              where('workspaceId', '==', SHARED_WORKSPACE_ID),
              limit(FIRESTORE_LIMITS.MEMBERS)
            ),
            (snap) => {
              const nextMembers: WorkspaceMember[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    uid: String(d.uid ?? docSnap.id),
                    email: String(d.email ?? ''),
                    displayName: String(d.displayName ?? d.email ?? 'Anggota'),
                    role: (d.role === 'admin' ? 'admin' : 'staff') as WorkspaceRole,
                    joinedVia: (d.joinedVia ?? 'approved') as WorkspaceMember['joinedVia'],
                    createdAt: timestampToIso(d.createdAt),
                    updatedAt: timestampToIso(d.updatedAt),
                  };
                })
                .sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === 'admin' ? -1 : 1));
              setMembers(nextMembers);

              const selfRecord = nextMembers.find((m) => m.uid === uid);
              if (selfRecord) {
                setMemberRole((prevRole) => {
                  if (prevRole !== selfRecord.role) {
                    setSyncNonce((n) => n + 1);
                  }
                  return selfRecord.role;
                });
              } else if (!isBootstrappedAdmin) {
                setSyncNonce((n) => n + 1);
              }
            },
            onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/members`)
          )
        );

        // 8. Admin-only Invites & Join Requests
        if (effectiveRole === 'admin' || isBootstrappedAdmin) {
          unsubscribers.push(
            onSnapshot(
              query(
                collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'invites'),
                where('workspaceId', '==', SHARED_WORKSPACE_ID),
                limit(FIRESTORE_LIMITS.INVITES)
              ),
              (snap) => {
                setInvites(
                  snap.docs.map((docSnap) => {
                    const d = docSnap.data();
                    return {
                      id: docSnap.id,
                      email: String(d.email ?? ''),
                      role: (d.role === 'admin' ? 'admin' : 'staff') as WorkspaceRole,
                      invitedBy: String(d.invitedBy ?? ''),
                      createdAt: timestampToIso(d.createdAt),
                    };
                  })
                );
              },
              onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/invites`)
            )
          );

          unsubscribers.push(
            onSnapshot(
              query(
                collection(db, 'workspaces', SHARED_WORKSPACE_ID, 'joinRequests'),
                where('workspaceId', '==', SHARED_WORKSPACE_ID),
                limit(FIRESTORE_LIMITS.JOIN_REQUESTS)
              ),
              (snap) => {
                setJoinRequests(
                  snap.docs
                    .map((docSnap) => {
                      const d = docSnap.data();
                      return {
                        uid: String(d.uid ?? docSnap.id),
                        email: String(d.email ?? ''),
                        displayName: String(d.displayName ?? d.email ?? 'Pengguna'),
                        status: (d.status ?? 'pending') as WorkspaceJoinRequest['status'],
                        createdAt: timestampToIso(d.createdAt),
                      };
                    })
                    .filter((req) => req.status === 'pending')
                );
              },
              onListenerError(OperationType.LIST, `workspaces/${SHARED_WORKSPACE_ID}/joinRequests`)
            )
          );
        } else {
          setInvites([]);
          setJoinRequests([]);
        }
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
  }, [authReady, uid, userEmail, userDisplayName, syncNonce, reportAsyncSyncError]);

  const isCloudWriteReady = () => Boolean(actorRef.current && accessPhaseRef.current === 'active');

  const updateProfile = useCallback(
    (updates: Partial<BusinessProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...updates },
      }));
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncUpdateProfile(SHARED_WORKSPACE_ID, currentActor, updates).catch(
          reportAsyncSyncError
        );
      }
    },
    [reportAsyncSyncError]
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
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncAddProduct(SHARED_WORKSPACE_ID, currentActor, newProduct).catch(
          reportAsyncSyncError
        );
      }
      return newProduct;
    },
    [reportAsyncSyncError]
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Product>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      }));
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncUpdateProduct(SHARED_WORKSPACE_ID, currentActor, id, updates).catch(
          reportAsyncSyncError
        );
      }
    },
    [reportAsyncSyncError]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      if (isCloudWriteReady()) {
        void syncDeleteProduct(SHARED_WORKSPACE_ID, id).catch(reportAsyncSyncError);
      }
    },
    [reportAsyncSyncError]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      const existingProd = latestStateRef.current.products.find((p) => p.id === id);
      const shouldSync = Boolean(existingProd && existingProd.trackStock);

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id && p.trackStock ? { ...p, stock: Math.max(0, p.stock + delta) } : p
        ),
      }));
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active' && shouldSync) {
        void syncAdjustProductStock(SHARED_WORKSPACE_ID, currentActor, id, delta).catch(
          reportAsyncSyncError
        );
      }
    },
    [reportAsyncSyncError]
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
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncAddCustomer(SHARED_WORKSPACE_ID, currentActor, newCustomer).catch(
          reportAsyncSyncError
        );
      }
      return newCustomer;
    },
    [reportAsyncSyncError]
  );

  const updateCustomer = useCallback(
    (id: string, updates: Partial<Customer>) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncUpdateCustomer(SHARED_WORKSPACE_ID, currentActor, id, updates).catch(
          reportAsyncSyncError
        );
      }
    },
    [reportAsyncSyncError]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
      }));
      if (isCloudWriteReady()) {
        void syncDeleteCustomer(SHARED_WORKSPACE_ID, id).catch(reportAsyncSyncError);
      }
    },
    [reportAsyncSyncError]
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
      const currentActor = actorRef.current;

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
        createdByName: currentActor?.displayName,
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
        createdByName: currentActor?.displayName,
      };

      const qtyMap = new Map<string, number>();
      for (const item of payload.items) {
        qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.qty);
      }

      const currentSnap = latestStateRef.current;
      const soldQtyUpdates: Array<{ productId: string; soldQty: number }> = [];
      for (const p of currentSnap.products) {
        const soldQty = qtyMap.get(p.id);
        if (soldQty && p.trackStock) {
          soldQtyUpdates.push({ productId: p.id, soldQty });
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

      if (currentActor && accessPhaseRef.current === 'active') {
        void syncCreateSaleBundle(
          SHARED_WORKSPACE_ID,
          currentActor,
          transaction,
          cashEntry,
          soldQtyUpdates,
          customerPhoneBackfill
        ).catch(reportAsyncSyncError);
      }

      return transaction;
    },
    [reportAsyncSyncError]
  );

  const addCashflowEntry = useCallback(
    (entry: Omit<CashflowEntry, 'id'>) => {
      const currentActor = actorRef.current;
      const newEntry: CashflowEntry = {
        ...entry,
        id: `CF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdByName: currentActor?.displayName,
      };
      setState((prev) => ({
        ...prev,
        cashflow: [newEntry, ...prev.cashflow],
      }));
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncAddCashflow(SHARED_WORKSPACE_ID, currentActor, newEntry).catch(
          reportAsyncSyncError
        );
      }
      return newEntry;
    },
    [reportAsyncSyncError]
  );

  const deleteCashflowEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        cashflow: prev.cashflow.filter((e) => e.id !== id),
      }));
      if (isCloudWriteReady()) {
        void syncDeleteCashflow(SHARED_WORKSPACE_ID, id).catch(reportAsyncSyncError);
      }
    },
    [reportAsyncSyncError]
  );

  const updateDrawerDenomination = useCallback(
    (drawerId: string, denomination: number, count: number) => {
      const safeCount = Math.max(0, Math.floor(count) || 0);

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

      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        let denomMap = pendingDrawerDenomsRef.current.get(drawerId);
        if (!denomMap) {
          denomMap = new Map<number, number>();
          pendingDrawerDenomsRef.current.set(drawerId, denomMap);
        }
        denomMap.set(denomination, safeCount);

        const existingTimer = drawerTimersRef.current.get(drawerId);
        if (existingTimer) {
          clearTimeout(existingTimer);
        }
        const timer = setTimeout(() => {
          drawerTimersRef.current.delete(drawerId);
          const pendingMap = pendingDrawerDenomsRef.current.get(drawerId);
          pendingDrawerDenomsRef.current.delete(drawerId);
          const latestActor = actorRef.current;
          if (pendingMap && pendingMap.size > 0 && latestActor && accessPhaseRef.current === 'active') {
            const updates = Array.from(pendingMap.entries()).map(([denom, val]) => ({
              denomination: denom,
              count: val,
            }));
            void syncUpdateCashDrawerDenomination(
              SHARED_WORKSPACE_ID,
              latestActor,
              drawerId,
              updates
            ).catch(reportAsyncSyncError);
          }
        }, 850);
        drawerTimersRef.current.set(drawerId, timer);
      }
    },
    [reportAsyncSyncError]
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
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        void syncAddCashDrawer(SHARED_WORKSPACE_ID, currentActor, newDrawer).catch(
          reportAsyncSyncError
        );
      }
    },
    [reportAsyncSyncError]
  );

  const switchPreset = useCallback(
    (type: BusinessType) => {
      const nextState = createPresetState(type);
      setState(nextState);
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        setSyncStatus('syncing');
        void replaceWorkspaceDataInFirestore(SHARED_WORKSPACE_ID, currentActor, nextState)
          .then(() => setSyncStatus('synced'))
          .catch(reportAsyncSyncError);
      }
    },
    [reportAsyncSyncError]
  );

  const clearAllData = useCallback(() => {
    const nextState = createEmptyState('WARUNG FOSMECH', 'retail');
    setState(nextState);
    const currentActor = actorRef.current;
    if (currentActor && accessPhaseRef.current === 'active') {
      setSyncStatus('syncing');
      void replaceWorkspaceDataInFirestore(SHARED_WORKSPACE_ID, currentActor, nextState)
        .then(() => setSyncStatus('synced'))
        .catch(reportAsyncSyncError);
    }
  }, [reportAsyncSyncError]);

  const importState = useCallback(
    (nextState: BusinessState) => {
      setState(nextState);
      const currentActor = actorRef.current;
      if (currentActor && accessPhaseRef.current === 'active') {
        setSyncStatus('syncing');
        void replaceWorkspaceDataInFirestore(SHARED_WORKSPACE_ID, currentActor, nextState)
          .then(() => setSyncStatus('synced'))
          .catch(reportAsyncSyncError);
      }
    },
    [reportAsyncSyncError]
  );

  const joinWithCode = useCallback(async (code: string) => {
    const currentActor = actorRef.current;
    if (!currentActor) return;
    setJoinActionBusy(true);
    setJoinActionError('');
    try {
      await joinWorkspaceWithCode(SHARED_WORKSPACE_ID, currentActor, code);
      clearPendingJoinCode();
      setSyncNonce((n) => n + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions')) {
        setJoinActionError('Kode gabung salah atau sedang dinonaktifkan oleh Admin.');
      } else {
        setJoinActionError(msg || 'Gagal bergabung dengan kode toko.');
      }
    } finally {
      setJoinActionBusy(false);
    }
  }, []);

  const inviteTeamMember = useCallback(
    async (email: string, role: WorkspaceRole) => {
      const currentActor = actorRef.current;
      if (!currentActor) return;
      await inviteMemberByEmail(SHARED_WORKSPACE_ID, currentActor.uid, email, role);
    },
    []
  );

  const cancelTeamInvite = useCallback(async (inviteId: string) => {
    await removeInvite(SHARED_WORKSPACE_ID, inviteId);
  }, []);

  const acceptJoinRequest = useCallback(
    async (req: WorkspaceJoinRequest, role: WorkspaceRole) => {
      await approveJoinRequest(SHARED_WORKSPACE_ID, req, role);
    },
    []
  );

  const declineJoinRequest = useCallback(async (requestUid: string) => {
    await rejectJoinRequest(SHARED_WORKSPACE_ID, requestUid);
  }, []);

  const changeMemberRole = useCallback(async (memberUid: string, role: WorkspaceRole) => {
    await updateMemberRole(SHARED_WORKSPACE_ID, memberUid, role);
  }, []);

  const kickTeamMember = useCallback(async (memberUid: string) => {
    await removeWorkspaceMember(SHARED_WORKSPACE_ID, memberUid);
    if (actorRef.current?.uid === memberUid) {
      setSyncNonce((n) => n + 1);
    }
  }, []);

  const regenerateJoinCode = useCallback(async () => {
    const currentActor = actorRef.current;
    if (!currentActor) return;
    await updateWorkspaceJoinSettings(SHARED_WORKSPACE_ID, currentActor, {
      joinCode: generateJoinCode(8),
      joinCodeEnabled: true,
    });
  }, []);

  const toggleJoinCodeEnabled = useCallback(async (enabled: boolean) => {
    const currentActor = actorRef.current;
    if (!currentActor) return;
    await updateWorkspaceJoinSettings(SHARED_WORKSPACE_ID, currentActor, {
      joinCodeEnabled: enabled,
    });
  }, []);

  const mergeLocalDataToCloud = useCallback(async () => {
    const currentActor = actorRef.current;
    if (!currentActor || accessPhaseRef.current !== 'active') return;
    setSyncStatus('syncing');
    try {
      await mergeStateIntoWorkspace(SHARED_WORKSPACE_ID, currentActor, latestStateRef.current);
      setSyncStatus('synced');
    } catch (err) {
      reportAsyncSyncError(err);
    }
  }, [reportAsyncSyncError]);

  return {
    state,
    syncStatus,
    syncError,
    accessPhase,
    memberRole,
    teamConfig,
    members,
    invites,
    joinRequests,
    joinActionBusy,
    joinActionError,
    retrySync,
    joinWithCode,
    inviteTeamMember,
    cancelTeamInvite,
    acceptJoinRequest,
    declineJoinRequest,
    changeMemberRole,
    kickTeamMember,
    regenerateJoinCode,
    toggleJoinCodeEnabled,
    mergeLocalDataToCloud,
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
