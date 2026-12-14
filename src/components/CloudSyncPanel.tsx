import { Cloud, CloudOff, KeyRound, LogIn, LogOut, RefreshCw, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import type { CloudSyncStatus } from '../hooks/useBusinessStore';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../services/firestoreSync';
import type { WorkspaceAccessPhase, WorkspaceRole } from '../types/business';

interface CloudSyncPanelProps {
  variant?: 'sidebar' | 'settings';
  syncStatus: CloudSyncStatus;
  syncError: string;
  accessPhase: WorkspaceAccessPhase;
  memberRole: WorkspaceRole | null;
  memberCount: number;
  joinActionBusy?: boolean;
  joinActionError?: string;
  onRetrySync?: () => void;
  onJoinWithCode?: (code: string) => Promise<void>;
}

export function CloudSyncPanel({
  variant = 'sidebar',
  syncStatus,
  syncError,
  accessPhase,
  memberRole,
  memberCount,
  joinActionBusy = false,
  joinActionError = '',
  onRetrySync,
  onJoinWithCode,
}: CloudSyncPanelProps) {
  const { user, authReady, authLoading, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onJoinWithCode || !joinCodeInput.trim()) return;
    void onJoinWithCode(joinCodeInput.trim());
  };

  const statusLabel =
    accessPhase === 'pending_approval'
      ? 'Menunggu izin tim'
      : accessPhase === 'uninitialized'
        ? 'Tim belum diaktifkan'
        : accessPhase === 'checking' || syncStatus === 'syncing'
          ? 'Menyinkronkan...'
          : syncStatus === 'error'
            ? 'Sinkronisasi tertunda'
            : syncStatus === 'synced'
              ? `Terintegrasi (${memberCount} akun)`
              : 'Lokal (belum login)';

  if (variant === 'sidebar') {
    if (!authReady) return null;

    return (
      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
        {user ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Cloud
                  className={`w-3.5 h-3.5 shrink-0 ${
                    syncStatus === 'error' || accessPhase === 'pending_approval'
                      ? 'text-amber-600'
                      : 'text-teal-700'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-medium text-slate-700 truncate">
                  {statusLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {(syncStatus === 'error' || accessPhase === 'pending_approval' || accessPhase === 'uninitialized') &&
                  onRetrySync && (
                    <button
                      type="button"
                      onClick={onRetrySync}
                      title="Coba sinkron ulang"
                      aria-label="Coba sinkron ulang"
                      className="p-1 text-amber-700 hover:text-amber-900 rounded transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title="Keluar akun Google"
                  aria-label="Keluar akun Google"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            {accessPhase === 'pending_approval' && onJoinWithCode && (
              <form onSubmit={handleJoinSubmit} className="flex items-center gap-1 pt-1">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Kode gabung..."
                  aria-label="Kode gabung toko"
                  className="min-w-0 flex-1 px-2 py-1 text-[11px] font-mono uppercase border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                />
                <button
                  type="submit"
                  disabled={joinActionBusy || !joinCodeInput.trim()}
                  className="px-2 py-1 text-[11px] font-medium text-white bg-teal-700 rounded hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
                >
                  Gabung
                </button>
              </form>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span>{authLoading ? 'Menghubungkan...' : 'Masuk Google & Sinkron'}</span>
          </button>
        )}
        {(authError || syncError || joinActionError) && (
          <p className="text-[11px] text-amber-700 leading-snug">
            {authError || joinActionError || syncError}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      <div className="px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Sinkronisasi Cloud &amp; Integrasi Akun (Firebase)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Setiap perubahan produk, stok, transaksi kasir, pelanggan, dan keuangan terintegrasi secara real-time ke seluruh akun tim yang terhubung.
        </p>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            {user ? (
              <>
                <div className="flex items-center gap-2 font-medium text-slate-900">
                  <Cloud
                    className={`w-4 h-4 shrink-0 ${
                      syncStatus === 'error' ||
                      accessPhase === 'pending_approval' ||
                      accessPhase === 'uninitialized'
                        ? 'text-amber-600'
                        : 'text-teal-700'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{statusLabel}</span>
                </div>
                <p className="text-slate-600">
                  Akun aktif: <span className="font-medium text-slate-900">{user.email}</span>
                  {accessPhase === 'active' && memberRole && (
                    <span className="ml-2 font-medium text-teal-800">
                      ({memberRole === 'admin' ? 'Admin / Pemilik' : 'Kasir / Anggota Tim'})
                    </span>
                  )}
                </p>
                {accessPhase === 'active' && (
                  <p className="text-slate-500 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>
                      Terhubung ke ruang kerja bersama <strong>WARUNG FOSMECH</strong> ({memberCount} akun aktif).
                    </span>
                  </p>
                )}
                {accessPhase === 'pending_approval' && (
                  <p className="text-amber-800">
                    Permintaan akses sudah dikirim ke Admin. Masukkan Kode Gabung Toko di bawah untuk langsung terhubung, atau tunggu persetujuan Admin.
                  </p>
                )}
                {accessPhase === 'uninitialized' && (
                  <p className="text-amber-800">
                    Ruang kerja tim belum diaktifkan. Masuk sekali menggunakan akun Admin ({BOOTSTRAPPED_ADMIN_EMAIL}) untuk mengaktifkan integrasi lintas akun.
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 font-medium text-slate-900">
                  <CloudOff className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>Belum Terhubung ke Cloud</span>
                </div>
                <p className="text-slate-500">
                  Saat ini data hanya tersimpan di browser perangkat ini. Masuk dengan Google untuk menyinkronkan data dengan seluruh akun tim secara real-time.
                </p>
              </>
            )}
            {(authError || syncError || joinActionError) && (
              <p className="text-amber-700 font-medium pt-1">
                {authError || joinActionError || syncError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user &&
              (syncStatus === 'error' ||
                accessPhase === 'pending_approval' ||
                accessPhase === 'uninitialized') &&
              onRetrySync && (
                <button
                  type="button"
                  onClick={onRetrySync}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Coba Sinkron Ulang
                </button>
              )}
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Akun Google
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady || authLoading}
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authLoading ? 'Menghubungkan...' : 'Masuk dengan Google & Sinkronkan'}
              </button>
            )}
          </div>
        </div>

        {user && accessPhase === 'pending_approval' && onJoinWithCode && (
          <form
            onSubmit={handleJoinSubmit}
            className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700 shrink-0">
              <KeyRound className="w-4 h-4 text-teal-700" />
              <span>Punya Kode Gabung Toko?</span>
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-sm">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Contoh: AB12CD34"
                className="flex-1 px-3 py-1.5 text-xs font-mono uppercase border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
              <button
                type="submit"
                disabled={joinActionBusy || !joinCodeInput.trim()}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
              >
                {joinActionBusy ? 'Menggabungkan...' : 'Gabung Tim'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
