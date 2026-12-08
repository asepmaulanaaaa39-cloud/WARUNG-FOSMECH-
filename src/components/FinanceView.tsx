import { ArrowDownLeft, ArrowUpRight, Download, Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  CASH_DENOMINATIONS,
  type CashDrawerAccount,
  type CashflowEntry,
  type CashflowType,
  type PaymentMethod,
} from '../types/business';
import { downloadCSV, formatDateTimeID, formatRupiah } from '../utils/format';

interface FinanceViewProps {
  cashflow: CashflowEntry[];
  cashDrawers: CashDrawerAccount[];
  onAddEntry: (entry: Omit<CashflowEntry, 'id'>) => void;
  onDeleteEntry: (id: string) => void;
  onUpdateDrawerDenomination: (drawerId: string, denomination: number, count: number) => void;
  onAddCashDrawer: (name: string, description: string) => void;
}

type FinanceTab = 'ledger' | 'drawers';
type TypeFilter = 'all' | 'income' | 'expense';

const EXPENSE_CATEGORIES = [
  'Kulakan Stok',
  'Bahan Baku',
  'Gaji Karyawan',
  'Sewa Tempat',
  'Listrik & Air',
  'Operasional',
  'Pemasaran',
  'Lainnya',
];

const INCOME_CATEGORIES = [
  'Saldo Awal',
  'Penjualan',
  'Modal Tambahan',
  'Pemasukan Lainnya',
];

function computeDrawerTotal(drawer: CashDrawerAccount): number {
  return CASH_DENOMINATIONS.reduce(
    (sum, denom) => sum + denom * (drawer.counts[denom] || 0),
    0
  );
}

export function FinanceView({
  cashflow,
  cashDrawers,
  onAddEntry,
  onDeleteEntry,
  onUpdateDrawerDenomination,
  onAddCashDrawer,
}: FinanceViewProps) {
  const [activeTab, setActiveTab] = useState<FinanceTab>('drawers');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<CashflowType>('expense');
  const [category, setCategory] = useState('Kulakan Stok');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [wallet, setWallet] = useState('Kas Utama');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [errorMsg, setErrorMsg] = useState('');

  const [drawerModalOpen, setDrawerModalOpen] = useState(false);
  const [newDrawerName, setNewDrawerName] = useState('');
  const [newDrawerDesc, setNewDrawerDesc] = useState('');

  const totals = useMemo(() => {
    const income = cashflow
      .filter((c) => c.type === 'income')
      .reduce((sum, c) => sum + c.amount, 0);
    const expense = cashflow
      .filter((c) => c.type === 'expense')
      .reduce((sum, c) => sum + c.amount, 0);
    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [cashflow]);

  const drawerTotals = useMemo(() => {
    const items = cashDrawers.map((d) => ({
      id: d.id,
      name: d.name,
      total: computeDrawerTotal(d),
    }));
    const grandTotal = items.reduce((sum, item) => sum + item.total, 0);

    const combinedCounts: Record<number, number> = {};
    for (const denom of CASH_DENOMINATIONS) {
      combinedCounts[denom] = cashDrawers.reduce(
        (sum, d) => sum + (d.counts[denom] || 0),
        0
      );
    }

    return { items, grandTotal, combinedCounts };
  }, [cashDrawers]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cashflow
      .filter((entry) => {
        if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
        if (!q) return true;
        return (
          entry.description.toLowerCase().includes(q) ||
          entry.category.toLowerCase().includes(q) ||
          entry.paymentMethod.toLowerCase().includes(q) ||
          (entry.wallet || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [cashflow, search, typeFilter]);

  const openModal = (defaultType: CashflowType) => {
    setEntryType(defaultType);
    setCategory(defaultType === 'expense' ? 'Kulakan Stok' : 'Penjualan');
    setDescription('');
    setAmount('');
    setWallet(cashDrawers[0]?.name || 'Kas Utama');
    setDateInput(new Date().toISOString().slice(0, 10));
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!description.trim()) {
      setErrorMsg('Keterangan transaksi wajib diisi.');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Nominal harus lebih dari 0.');
      return;
    }

    const parsedDate = new Date(`${dateInput}T12:00:00`);
    onAddEntry({
      date: Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString(),
      type: entryType,
      category,
      description: description.trim(),
      amount: numericAmount,
      paymentMethod,
      wallet,
    });
    setModalOpen(false);
  };

  const handleAddDrawerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newDrawerName.trim()) return;
    onAddCashDrawer(newDrawerName, newDrawerDesc);
    setNewDrawerName('');
    setNewDrawerDesc('');
    setDrawerModalOpen(false);
  };

  const handleExportCSV = () => {
    if (activeTab === 'drawers') {
      downloadCSV(
        `pecahan-kas-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Akun Kas', ...CASH_DENOMINATIONS.map((d) => `Rp ${d}`), 'Jumlah Saldo (Rp)'],
        [
          ...cashDrawers.map((d) => [
            d.name,
            ...CASH_DENOMINATIONS.map((denom) => d.counts[denom] || 0),
            computeDrawerTotal(d),
          ]),
          [
            'TOTAL KESELURUHAN KAS',
            ...CASH_DENOMINATIONS.map((denom) => drawerTotals.combinedCounts[denom] || 0),
            drawerTotals.grandTotal,
          ],
        ]
      );
      return;
    }

    downloadCSV(
      `arus-kas-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Tanggal', 'Tipe', 'Kategori', 'Akun Kas', 'Keterangan', 'Metode', 'Nominal (Rp)'],
      filteredEntries.map((item) => [
        formatDateTimeID(item.date),
        item.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        item.category,
        item.wallet || '-',
        item.description,
        item.paymentMethod,
        item.type === 'income' ? item.amount : -item.amount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Keuangan, Kas &amp; Pecahan Uang
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola pecahan uang fisik kas laci, brankas, pemasukan, dan pengeluaran usaha.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => openModal('expense')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Catat Pemasukan / Keluar
          </button>
        </div>
      </div>

      {/* Top 4-Column Financial Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Fisik Kas (Gabungan)</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(drawerTotals.grandTotal)}
          </p>
          <p className="text-[11px] text-slate-500">
            {cashDrawers.length} dompet kas fisik
          </p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Pemasukan Buku</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-emerald-700">
            {formatRupiah(totals.income)}
          </p>
          <p className="text-[11px] text-slate-500">Termasuk saldo awal &amp; penjualan</p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Pengeluaran Buku</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-red-600">
            {formatRupiah(totals.expense)}
          </p>
          <p className="text-[11px] text-slate-500">Kulakan stok &amp; biaya operasional</p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Saldo Buku Arus Kas</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(totals.balance)}
          </p>
          <p className="text-[11px] text-slate-500">Selisih pemasukan &amp; pengeluaran</p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
          role="tablist"
          aria-label="Tampilan keuangan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'drawers'}
            onClick={() => setActiveTab('drawers')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'drawers'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            Pecahan Uang Kas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ledger'}
            onClick={() => setActiveTab('ledger')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'ledger'
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            Buku Pemasukan &amp; Pengeluaran
          </button>
        </div>

        {activeTab === 'drawers' && (
          <button
            type="button"
            onClick={() => setDrawerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 self-start sm:self-auto whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5" />
            Tambah Dompet Kas
          </button>
        )}
      </div>

      {activeTab === 'drawers' ? (
        cashDrawers.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Belum ada dompet kas</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Buat dompet kas (misalnya Kas Laci Toko atau Kas Simpanan) untuk mulai menghitung pecahan uang fisik secara otomatis.
            </p>
            <button
              type="button"
              onClick={() => setDrawerModalOpen(true)}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
            >
              Tambah Dompet Kas Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Combined Summary Table */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    TOTAL KESELURUHAN KAS GABUNGAN
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Otomatis menjumlahkan seluruh lembar pecahan dari semua dompet kas di bawah ini.
                  </p>
                </div>
              <p className="text-lg font-bold font-mono tabular-nums text-teal-700">
                {formatRupiah(drawerTotals.grandTotal)}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Pecahan Uang</th>
                    {CASH_DENOMINATIONS.map((denom) => (
                      <th key={denom} className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(denom)}
                      </th>
                    ))}
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Total Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  <tr className="h-10">
                    <td className="py-2 px-4 font-medium text-slate-700 whitespace-nowrap">Total Lembar</td>
                    {CASH_DENOMINATIONS.map((denom) => (
                      <td key={denom} className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {drawerTotals.combinedCounts[denom] || 0}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {Object.values(drawerTotals.combinedCounts).reduce((a, b) => a + b, 0)} lbr
                    </td>
                  </tr>
                  <tr className="h-10 bg-slate-50/50">
                    <td className="py-2 px-4 font-medium text-slate-700 whitespace-nowrap">Jumlah Total</td>
                    {CASH_DENOMINATIONS.map((denom) => {
                      const val = denom * (drawerTotals.combinedCounts[denom] || 0);
                      return (
                        <td key={denom} className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {val > 0 ? formatRupiah(val) : '-'}
                        </td>
                      );
                    })}
                    <td className="py-2 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(drawerTotals.grandTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Individual Cash Drawers */}
          {cashDrawers.map((drawer) => {
            const drawerSum = computeDrawerTotal(drawer);
            return (
              <section key={drawer.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{drawer.name}</h3>
                    {drawer.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{drawer.description}</p>
                    )}
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">Jumlah Saldo</p>
                    <p className="text-base font-semibold font-mono tabular-nums text-slate-900">
                      {formatRupiah(drawerSum)}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Pecahan</th>
                        {CASH_DENOMINATIONS.map((denom) => (
                          <th key={denom} className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatRupiah(denom)}
                          </th>
                        ))}
                        <th className="py-2.5 px-4 text-right whitespace-nowrap">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      <tr className="h-12">
                        <td className="py-2 px-4 font-medium text-slate-700 whitespace-nowrap">
                          Total Lembar
                        </td>
                        {CASH_DENOMINATIONS.map((denom) => (
                          <td key={denom} className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={drawer.counts[denom] ?? 0}
                              onChange={(e) =>
                                onUpdateDrawerDenomination(drawer.id, denom, Number(e.target.value))
                              }
                              aria-label={`${drawer.name} lembar ${formatRupiah(denom)}`}
                              className="w-16 px-2 py-1 text-right font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                            />
                          </td>
                        ))}
                        <td className="py-2 px-4 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {Object.values(drawer.counts).reduce((a, b) => a + (b || 0), 0)} lbr
                        </td>
                      </tr>
                      <tr className="h-10 bg-slate-50/50">
                        <td className="py-2 px-4 font-medium text-slate-700 whitespace-nowrap">
                          Jumlah Total
                        </td>
                        {CASH_DENOMINATIONS.map((denom) => {
                          const val = denom * (drawer.counts[denom] || 0);
                          return (
                            <td key={denom} className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                              {val > 0 ? formatRupiah(val) : '-'}
                            </td>
                          );
                        })}
                        <td className="py-2 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(drawerSum)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari keterangan, kategori, atau akun kas..."
                aria-label="Cari catatan keuangan"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div
              className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start md:self-auto"
              role="group"
              aria-label="Filter tipe arus kas"
            >
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'income', label: 'Pemasukan' },
                  { id: 'expense', label: 'Pengeluaran' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {cashflow.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-900">Belum ada catatan arus kas</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Penjualan dari kasir otomatis tercatat di sini. Anda juga bisa mencatat pemasukan atau pengeluaran operasional secara manual.
                </p>
                <button
                  type="button"
                  onClick={() => openModal('expense')}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
                >
                  Catat Transaksi Kas
                </button>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="p-8 text-center space-y-1">
                <p className="text-sm font-medium text-slate-900">Tidak ada catatan yang cocok</p>
                <p className="text-xs text-slate-500">Coba ubah filter atau kata kunci pencarian.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Tanggal</th>
                      <th className="py-2.5 px-4">Tipe</th>
                      <th className="py-2.5 px-4">Kategori</th>
                      <th className="py-2.5 px-4">Akun Kas</th>
                      <th className="py-2.5 px-4">Keterangan</th>
                      <th className="py-2.5 px-4 text-right">Nominal</th>
                      <th className="py-2.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredEntries.map((entry) => {
                      const isIncome = entry.type === 'income';
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50 transition-colors h-11">
                          <td className="py-2 px-5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDateTimeID(entry.date)}
                          </td>
                          <td className="py-2 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium ${
                                isIncome ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {isIncome ? (
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              )}
                              {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                            </span>
                          </td>
                          <td className="py-2 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {entry.category}
                          </td>
                          <td className="py-2 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {entry.wallet || entry.paymentMethod}
                          </td>
                          <td className="py-2 px-4 text-slate-900 max-w-[260px] truncate">
                            {entry.description}
                          </td>
                          <td
                            className={`py-2 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              isIncome ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatRupiah(entry.amount)}
                          </td>
                          <td className="py-2 px-5 text-right whitespace-nowrap">
                            {entry.referenceId ? (
                              <span className="text-[11px] text-slate-400">Otomatis</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id)}
                                aria-label={`Hapus ${entry.description}`}
                                className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Cashflow Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashflow-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="cashflow-modal-title" className="text-sm font-semibold text-slate-900">
                Catat Pemasukan / Pengeluaran
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded"
                aria-label="Tutup modal transaksi kas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">Jenis Catatan</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryType('expense');
                      setCategory('Kulakan Stok');
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md border transition-colors ${
                      entryType === 'expense'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryType('income');
                      setCategory('Penjualan');
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md border transition-colors ${
                      entryType === 'income'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Pemasukan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cf-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    id="cf-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  >
                    {(entryType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cf-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    id="cf-date"
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cf-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  id="cf-desc"
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Beli kertas HVS F4 1 rim"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cf-amount" className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    id="cf-amount"
                    type="number"
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="50000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="cf-wallet" className="block text-xs font-medium text-slate-700 mb-1">
                    Akun Kas
                  </label>
                  <select
                    id="cf-wallet"
                    value={wallet}
                    onChange={(e) => setWallet(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  >
                    {cashDrawers.length === 0 ? (
                      <>
                        <option value="Kas Utama">Kas Utama</option>
                        <option value="Rekening Bank">Rekening Bank</option>
                      </>
                    ) : (
                      <>
                        {cashDrawers.map((d) => (
                          <option key={d.id} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                        <option value="Lainnya">Lainnya</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="cf-method" className="block text-xs font-medium text-slate-700 mb-1">
                    Metode
                  </label>
                  <select
                    id="cf-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Kartu">Kartu</option>
                  </select>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-red-600 font-medium" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Cash Drawer Modal */}
      {drawerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-modal-title"
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="drawer-modal-title" className="text-sm font-semibold text-slate-900">
                Tambah Dompet Kas Baru
              </h2>
              <button
                type="button"
                onClick={() => setDrawerModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded"
                aria-label="Tutup modal dompet kas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddDrawerSubmit} className="p-5 space-y-4">
              <div>
                <label htmlFor="drawer-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Kas
                </label>
                <input
                  id="drawer-name"
                  type="text"
                  required
                  value={newDrawerName}
                  onChange={(e) => setNewDrawerName(e.target.value)}
                  placeholder="Contoh: KAS CADANGAN"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="drawer-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  id="drawer-desc"
                  type="text"
                  value={newDrawerDesc}
                  onChange={(e) => setNewDrawerDesc(e.target.value)}
                  placeholder="Opsional..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDrawerModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800"
                >
                  Tambah Kas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
