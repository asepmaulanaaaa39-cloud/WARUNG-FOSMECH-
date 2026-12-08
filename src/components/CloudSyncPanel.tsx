import { Cloud, CloudOff, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import type { CloudSyncStatus } from '../hooks/useBusinessStore';

interface CloudSyncPanelProps {
  variant?: 'sidebar' | 'settings';
  syncStatus: CloudSyncStatus;
  syncError: string;
  onRetrySync?: () => void;
}

export function CloudSyncPanel({
  variant = 'sidebar',
  syncStatus,
  syncError,
  onRetrySync,
}: CloudSyncPanelProps) {
  const { user, authReady, authLoading, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();

  const statusLabel =
    syncStatus === 'synced'
      ? 'Tersinkron ke Cloud'
      : syncStatus === 'syncing'
        ? 'Menyinkronkan...'
        : syncStatus === 'error'
          ? 'Sinkronisasi tertunda'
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
                    syncStatus === 'error' ? 'text-amber-600' : 'text-teal-700'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-medium text-slate-700 truncate">
                  {statusLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {syncStatus === 'error' && onRetrySync && (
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
        {(authError || syncError) && (
          <p className="text-[11px] text-amber-700 leading-snug">{authError || syncError}</p>
        )}
      </div>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      <div className="px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Sinkronisasi Cloud &amp; Akun (Firebase)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Masuk dengan akun Google agar data produk, transaksi, kasir, dan keuangan tersimpan aman di cloud dan otomatis sinkron antarperangkat.
        </p>
      </div>

      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 text-xs">
          {user ? (
            <>
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <Cloud
                  className={`w-4 h-4 shrink-0 ${
                    syncStatus === 'error' ? 'text-amber-600' : 'text-teal-700'
                  }`}
                  aria-hidden="true"
                />
                <span>{statusLabel}</span>
              </div>
              <p className="text-slate-600">
                Akun aktif: <span className="font-medium text-slate-900">{user.email}</span>
              </p>
              <p className="text-slate-500">
                Setiap perubahan produk, transaksi, dan kas otomatis tersimpan ke database cloud milik akun ini.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <CloudOff className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Belum Terhubung ke Cloud</span>
              </div>
              <p className="text-slate-500">
                Saat ini data hanya tersimpan di browser perangkat ini. Masuk dengan Google untuk mencadangkan dan menyinkronkan data secara real-time.
              </p>
            </>
          )}
          {(authError || syncError) && (
            <p className="text-amber-700 font-medium pt-1">{authError || syncError}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user && syncStatus === 'error' && onRetrySync && (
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
    </section>
  );
}
