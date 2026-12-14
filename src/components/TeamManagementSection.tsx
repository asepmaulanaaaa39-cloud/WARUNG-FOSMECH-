import {
  Check,
  Copy,
  KeyRound,
  Link2,
  MailPlus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import type {
  WorkspaceInvite,
  WorkspaceJoinRequest,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTeamConfig,
} from '../types/business';

interface TeamManagementSectionProps {
  memberRole: WorkspaceRole | null;
  teamConfig: WorkspaceTeamConfig | null;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  joinRequests: WorkspaceJoinRequest[];
  onInviteMember: (email: string, role: WorkspaceRole) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onApproveRequest: (req: WorkspaceJoinRequest, role: WorkspaceRole) => Promise<void>;
  onDeclineRequest: (uid: string) => Promise<void>;
  onChangeMemberRole: (uid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onRegenerateJoinCode: () => Promise<void>;
  onToggleJoinCodeEnabled: (enabled: boolean) => Promise<void>;
}

export function TeamManagementSection({
  memberRole,
  teamConfig,
  members,
  invites,
  joinRequests,
  onInviteMember,
  onCancelInvite,
  onApproveRequest,
  onDeclineRequest,
  onChangeMemberRole,
  onRemoveMember,
  onRegenerateJoinCode,
  onToggleJoinCodeEnabled,
}: TeamManagementSectionProps) {
  const { user } = useFirebaseAuth();
  const isAdmin = memberRole === 'admin';

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('staff');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  const shareLink =
    typeof window !== 'undefined' && teamConfig?.joinCode
      ? `${window.location.origin}/?gabung=${teamConfig.joinCode}`
      : '';

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setActionError('Gagal menyalin ke clipboard.');
    }
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inviteEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setActionError('Masukkan alamat email Google yang valid.');
      return;
    }
    setActionError('');
    setActionMsg('');
    setInviteBusy(true);
    try {
      await onInviteMember(cleaned, inviteRole);
      setInviteEmail('');
      setActionMsg(`Undangan untuk ${cleaned} disimpan. Akun ini akan otomatis tersinkron saat login.`);
      setTimeout(() => setActionMsg(''), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengirim undangan.');
    } finally {
      setInviteBusy(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700" />
            <span>Tim &amp; Integrasi Lintas Akun</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Semua akun yang terdaftar di sini berbagi katalog, stok, transaksi kasir, pelanggan, dan laporan keuangan yang sama secara real-time.
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-teal-800 shrink-0">
          {members.length} akun terhubung
        </span>
      </div>

      {/* Admin: Pending Join Requests */}
      {isAdmin && joinRequests.length > 0 && (
        <div className="p-5 bg-amber-50/50 space-y-3">
          <p className="text-xs font-semibold text-amber-900">
            Permintaan Bergabung Menunggu Persetujuan ({joinRequests.length})
          </p>
          <div className="divide-y divide-amber-200/70 bg-white border border-amber-200 rounded-md">
            {joinRequests.map((req) => (
              <div
                key={req.uid}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{req.displayName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{req.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onApproveRequest(req, 'staff')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded hover:bg-teal-800 whitespace-nowrap"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Terima (Kasir)
                  </button>
                  <button
                    type="button"
                    onClick={() => void onApproveRequest(req, 'admin')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Terima (Admin)
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeclineRequest(req.uid)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    aria-label={`Tolak ${req.email}`}
                    title="Tolak"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin: Join Code & Shareable Link */}
      {isAdmin && teamConfig && (
        <div className="p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-teal-700" />
                Kode Gabung &amp; Tautan Undangan Tim
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Kirim kode atau tautan ke perangkat kasir lain agar langsung terhubung setelah login Google.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={teamConfig.joinCodeEnabled}
                onChange={(e) => void onToggleJoinCodeEnabled(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              Aktifkan kode gabung
            </label>
          </div>

          {teamConfig.joinCodeEnabled && teamConfig.joinCode && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md">
                <span className="text-xs font-mono font-bold tracking-wider text-slate-900">
                  {teamConfig.joinCode}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(teamConfig.joinCode, 'code')}
                  className="text-xs text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 font-medium"
                >
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedType === 'code' ? 'Tersalin' : 'Salin Kode'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => void copyText(shareLink, 'link')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedType === 'link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                {copiedType === 'link' ? 'Link Undangan Tersalin' : 'Salin Link Undangan'}
              </button>

              <button
                type="button"
                onClick={() => void onRegenerateJoinCode()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Buat Kode Baru
              </button>
            </div>
          )}
        </div>
      )}

      {/* Admin: Invite by Email */}
      {isAdmin && (
        <div className="p-5 space-y-3">
          <form onSubmit={handleInviteSubmit} className="space-y-2.5">
            <label htmlFor="invite-email" className="block text-xs font-semibold text-slate-900">
              Undang Akun Google Secara Langsung
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="email.kasir@gmail.com"
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                aria-label="Peran undangan"
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              >
                <option value="staff">Kasir / Anggota</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={inviteBusy || !inviteEmail.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
              >
                <MailPlus className="w-3.5 h-3.5" />
                {inviteBusy ? 'Menyimpan...' : 'Undang Akun'}
              </button>
            </div>
          </form>

          {actionMsg && <p className="text-xs text-emerald-700 font-medium">{actionMsg}</p>}
          {actionError && <p className="text-xs text-red-600 font-medium">{actionError}</p>}

          {invites.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500">
                Menunggu Login ({invites.length})
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800 truncate">{inv.email}</span>
                      <span className="ml-2 text-[11px] text-slate-500">
                        ({inv.role === 'admin' ? 'Admin' : 'Kasir'})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onCancelInvite(inv.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      title="Batalkan undangan"
                      aria-label={`Batalkan undangan ${inv.email}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Team Members */}
      <div className="p-5 space-y-3">
        <p className="text-xs font-semibold text-slate-900">Akun yang Terhubung</p>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
          {members.map((m) => {
            const isSelf = m.uid === user?.uid;
            return (
              <div
                key={m.uid}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {m.displayName} {isSelf && <span className="text-teal-700">(Anda)</span>}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{m.email}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isAdmin && !isSelf ? (
                    <select
                      value={m.role}
                      onChange={(e) =>
                        void onChangeMemberRole(m.uid, e.target.value as WorkspaceRole)
                      }
                      aria-label={`Ubah peran ${m.email}`}
                      className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                    >
                      <option value="staff">Kasir / Anggota</option>
                      <option value="admin">Admin</option>
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-600 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded">
                      {m.role === 'admin' ? 'Admin' : 'Kasir'}
                    </span>
                  )}

                  {(isAdmin && !isSelf) || (!isAdmin && isSelf) ? (
                    confirmRemoveUid === m.uid ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(null)}
                          className="px-2 py-1 text-[11px] border border-slate-200 rounded text-slate-600"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onRemoveMember(m.uid);
                            setConfirmRemoveUid(null);
                          }}
                          className="px-2 py-1 text-[11px] bg-red-600 text-white rounded"
                        >
                          {isSelf ? 'Keluar Tim' : 'Cabut'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveUid(m.uid)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 rounded"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        {isSelf ? 'Keluar Tim' : 'Hapus'}
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
