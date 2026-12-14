import { Check, Download, ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BUSINESS_TYPE_LABELS } from '../data/presets';
import type {
  BusinessProfile,
  BusinessState,
  BusinessType,
  WorkspaceAccessPhase,
  WorkspaceInvite,
  WorkspaceJoinRequest,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTeamConfig,
} from '../types/business';
import { compressImageFile } from '../utils/image';
import type { CloudSyncStatus } from '../hooks/useBusinessStore';
import { CloudSyncPanel } from './CloudSyncPanel';
import { ProductThumbnail } from './ProductThumbnail';
import { PWAInstallButton } from './PWAInstallButton';
import { TeamManagementSection } from './TeamManagementSection';

interface SettingsViewProps {
  state: BusinessState;
  syncStatus: CloudSyncStatus;
  syncError: string;
  accessPhase: WorkspaceAccessPhase;
  memberRole: WorkspaceRole | null;
  teamConfig: WorkspaceTeamConfig | null;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  joinRequests: WorkspaceJoinRequest[];
  joinActionBusy: boolean;
  joinActionError: string;
  onRetrySync?: () => void;
  onJoinWithCode: (code: string) => Promise<void>;
  onInviteMember: (email: string, role: WorkspaceRole) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onApproveRequest: (req: WorkspaceJoinRequest, role: WorkspaceRole) => Promise<void>;
  onDeclineRequest: (uid: string) => Promise<void>;
  onChangeMemberRole: (uid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onRegenerateJoinCode: () => Promise<void>;
  onToggleJoinCodeEnabled: (enabled: boolean) => Promise<void>;
  onUpdateProfile: (updates: Partial<BusinessProfile>) => void;
  onSwitchPreset: (type: BusinessType) => void;
  onClearAllData: () => void;
  onImportState: (nextState: BusinessState) => void;
}

export function SettingsView({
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
  onRetrySync,
  onJoinWithCode,
  onInviteMember,
  onCancelInvite,
  onApproveRequest,
  onDeclineRequest,
  onChangeMemberRole,
  onRemoveMember,
  onRegenerateJoinCode,
  onToggleJoinCodeEnabled,
  onUpdateProfile,
  onSwitchPreset,
  onClearAllData,
  onImportState,
}: SettingsViewProps) {
  const [name, setName] = useState(state.profile.name);
  const [type, setType] = useState<BusinessType>(state.profile.type);
  const [address, setAddress] = useState(state.profile.address);
  const [phone, setPhone] = useState(state.profile.phone);
  const [taxRate, setTaxRate] = useState(String(state.profile.taxRate));
  const [receiptFooter, setReceiptFooter] = useState(state.profile.receiptFooter);
  const [logoUrl, setLogoUrl] = useState(state.profile.logoUrl ?? '');
  const [logoError, setLogoError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const [pendingPreset, setPendingPreset] = useState<BusinessType | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importStatus, setImportStatus] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(state.profile.name);
    setType(state.profile.type);
    setAddress(state.profile.address);
    setPhone(state.profile.phone);
    setTaxRate(String(state.profile.taxRate));
    setReceiptFooter(state.profile.receiptFooter);
    setLogoUrl(state.profile.logoUrl ?? '');
  }, [state.profile]);

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError('');
    try {
      const compressed = await compressImageFile(file, 320, 0.85);
      setLogoUrl(compressed);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses file logo.');
    }
    e.target.value = '';
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: name.trim() || 'WARUNG FOSMECH',
      type,
      address: address.trim(),
      phone: phone.trim(),
      taxRate: Math.max(0, Math.min(100, Number(taxRate) || 0)),
      receiptFooter: receiptFooter.trim(),
      logoUrl: logoUrl.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `backup-bisnis-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BusinessState;
        if (parsed && parsed.profile && Array.isArray(parsed.products) && Array.isArray(parsed.sales)) {
          onImportState(parsed);
          setImportStatus('Data cadangan berhasil dipulihkan.');
        } else {
          setImportStatus('Format file JSON tidak sesuai.');
        }
      } catch {
        setImportStatus('Gagal membaca file JSON.');
      }
      setTimeout(() => setImportStatus(''), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
          Pengaturan Bisnis &amp; Data
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Sesuaikan identitas usaha pada struk digital, sinkronisasi cloud, atau ganti contoh data sesuai jenis bisnis Anda.
        </p>
      </div>

      <CloudSyncPanel
        variant="settings"
        syncStatus={syncStatus}
        syncError={syncError}
        accessPhase={accessPhase}
        memberRole={memberRole}
        memberCount={members.length}
        joinActionBusy={joinActionBusy}
        joinActionError={joinActionError}
        onRetrySync={onRetrySync}
        onJoinWithCode={onJoinWithCode}
      />

      {accessPhase === 'active' && (
        <TeamManagementSection
          memberRole={memberRole}
          teamConfig={teamConfig}
          members={members}
          invites={invites}
          joinRequests={joinRequests}
          onInviteMember={onInviteMember}
          onCancelInvite={onCancelInvite}
          onApproveRequest={onApproveRequest}
          onDeclineRequest={onDeclineRequest}
          onChangeMemberRole={onChangeMemberRole}
          onRemoveMember={onRemoveMember}
          onRegenerateJoinCode={onRegenerateJoinCode}
          onToggleJoinCodeEnabled={onToggleJoinCodeEnabled}
        />
      )}

      {/* Business Identity Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
      >
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Profil &amp; Struk Usaha</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Informasi ini tampil pada bagian atas dan bawah struk penjualan pelanggan.
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
            <ProductThumbnail
              src={logoUrl}
              alt={`Logo ${name || 'Usaha'}`}
              fit="contain"
              iconSize="md"
              className="w-16 h-16 rounded-md border border-slate-200 bg-white p-1"
            />
            <div className="space-y-2">
              <div>
                <p className="text-xs font-medium text-slate-700">Logo Usaha</p>
                <p className="text-[11px] text-slate-500">
                  Ditampilkan di menu samping dan bagian atas struk transaksi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {logoUrl ? 'Ganti Logo' : 'Unggah Logo'}
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Logo
                  </button>
                )}
              </div>
              {logoError && <p className="text-[11px] text-rose-600">{logoError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="biz-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Bisnis / Toko
              </label>
              <input
                id="biz-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="biz-type" className="block text-xs font-medium text-slate-700 mb-1">
                Bidang Usaha
              </label>
              <select
                id="biz-type"
                value={type}
                onChange={(e) => setType(e.target.value as BusinessType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              >
                {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((key) => (
                  <option key={key} value={key}>
                    {BUSINESS_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="biz-address" className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Usaha
              </label>
              <input
                id="biz-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Contoh No. 10, Kota"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="biz-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Telepon / WhatsApp
              </label>
              <input
                id="biz-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="biz-tax" className="block text-xs font-medium text-slate-700 mb-1">
                Pajak / PPN (%)
              </label>
              <input
                id="biz-tax"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-footer" className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Kaki Struk
              </label>
              <input
                id="biz-footer"
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder="Terima kasih telah berbelanja!"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 flex items-center justify-between gap-4">
          <div className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
            {savedNotice && (
              <>
                <Check className="w-4 h-4" />
                Pengaturan bisnis berhasil disimpan.
              </>
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Template Switcher */}
      <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Template Contoh Data Usaha</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Muat contoh produk, transaksi, dan kategori sesuai sektor bisnis Anda atau mulai dari nol.
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((key) => {
              const isSelected = pendingPreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPendingPreset(key)}
                  className={`text-left p-4 rounded-md border transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/40'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {BUSINESS_TYPE_LABELS[key]}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {key === 'atk-print' && 'Produk ATK, layanan Scan/Print/Fotocopy/Jilid, dan modal print.'}
                    {key === 'kuliner' && 'Menu minuman, makanan, HPP cup, dan pesanan kafe.'}
                    {key === 'retail' && 'Katalog pakaian/barang, kode SKU, dan stok toko.'}
                    {key === 'jasa' && 'Layanan tanpa batas stok, satuan kg/pasang, & produk tambahan.'}
                  </p>
                </button>
              );
            })}
          </div>

          {pendingPreset && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-md">
              <p className="text-xs text-amber-900">
                Memuat template <strong>{BUSINESS_TYPE_LABELS[pendingPreset]}</strong> akan mengganti seluruh produk, transaksi, dan pelanggan saat ini.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingPreset(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchPreset(pendingPreset);
                    setPendingPreset(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800"
                >
                  Terapkan Template
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Backup & Reset */}
      <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Cadangkan &amp; Reset Data</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Data tersimpan otomatis di browser Anda. Unduh file JSON secara berkala sebagai cadangan.
          </p>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Cadangan (JSON)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Pulihkan Data (JSON)
            </button>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-md hover:bg-red-50 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Kosongkan Semua Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-600 font-medium">Yakin hapus semua data?</span>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="px-2.5 py-1.5 text-xs bg-red-600 text-white rounded hover:bg-red-700"
              >
                Ya, Kosongkan
              </button>
            </div>
          )}
        </div>

        {importStatus && (
          <div className="px-5 py-3 bg-slate-50 text-xs text-slate-700 font-medium">
            {importStatus}
          </div>
        )}
      </section>

      {/* Install Web App */}
      <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Download Aplikasi Web (HP &amp; Laptop)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pasang aplikasi web langsung ke layar utama HP Android, iPhone, atau desktop agar cepat dibuka dan tetap jalan saat offline.
          </p>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs text-slate-600">
            <p className="font-medium text-slate-800">
              Dukungan Offline &amp; Ikon Layar Utama Aktif
            </p>
            <p>
              Aplikasi web akan terpasang dengan ikon WARUNG FOSMECH dan tampilan layar penuh seperti aplikasi mandiri.
            </p>
          </div>
          <PWAInstallButton variant="settings" />
        </div>
      </section>
    </div>
  );
}
