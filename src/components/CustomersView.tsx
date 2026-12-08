import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Customer, SaleTransaction } from '../types/business';
import { formatDateID, formatRupiah } from '../utils/format';

interface CustomersViewProps {
  customers: Customer[];
  sales: SaleTransaction[];
  onAddCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => void;
  onUpdateCustomer: (id: string, updates: Partial<Customer>) => void;
  onDeleteCustomer: (id: string) => void;
}

export function CustomersView({
  customers,
  sales,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const customerStats = useMemo(() => {
    const map = new Map<string, { orders: number; totalSpend: number; lastOrder: string | null }>();
    for (const sale of sales) {
      if (!sale.customerId) continue;
      const existing = map.get(sale.customerId) ?? { orders: 0, totalSpend: 0, lastOrder: null };
      existing.orders += 1;
      existing.totalSpend += sale.total;
      if (!existing.lastOrder || new Date(sale.createdAt) > new Date(existing.lastOrder)) {
        existing.lastOrder = sale.createdAt;
      }
      map.set(sale.customerId, existing);
    }
    return map;
  }, [sales]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [customers, search]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingId(customer.id);
    setName(customer.name);
    setPhone(customer.phone);
    setEmail(customer.email);
    setNotes(customer.notes);
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Nama pelanggan wajib diisi.');
      return;
    }

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      notes: notes.trim(),
    };

    if (editingId) {
      onUpdateCustomer(editingId, payload);
    } else {
      onAddCustomer(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Direktori Pelanggan
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Simpan kontak pelanggan dan pantau riwayat belanja untuk layanan lebih personal.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Tambah Pelanggan
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, nomor WhatsApp, atau email..."
          aria-label="Cari pelanggan"
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {customers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Belum ada data pelanggan</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Catat pelanggan tetap Anda agar mudah dihubungi dan tercatat total transaksinya saat checkout di kasir.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
            >
              Tambah Pelanggan Pertama
            </button>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <p className="text-sm font-medium text-slate-900">Pelanggan tidak ditemukan</p>
            <p className="text-xs text-slate-500">Coba kata kunci lain.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Nama Pelanggan</th>
                  <th className="py-2.5 px-4">WhatsApp / Telepon</th>
                  <th className="py-2.5 px-4">Catatan</th>
                  <th className="py-2.5 px-4 text-right">Order</th>
                  <th className="py-2.5 px-4 text-right">Total Belanja</th>
                  <th className="py-2.5 px-4 text-right">Terakhir Belanja</th>
                  <th className="py-2.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredCustomers.map((c) => {
                  const stats = customerStats.get(c.id) ?? {
                    orders: 0,
                    totalSpend: 0,
                    lastOrder: null,
                  };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors h-11">
                      <td className="py-2 px-5">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
                      </td>
                      <td className="py-2 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {c.phone || '-'}
                      </td>
                      <td className="py-2 px-4 text-xs text-slate-500 max-w-[220px] truncate">
                        {c.notes || '-'}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {stats.orders}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(stats.totalSpend)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {stats.lastOrder ? formatDateID(stats.lastOrder) : '-'}
                      </td>
                      <td className="py-2 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            aria-label={`Edit ${c.name}`}
                            className="p-1 text-slate-500 hover:text-teal-700 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomer(c.id)}
                            aria-label={`Hapus ${c.name}`}
                            className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="customer-modal-title" className="text-sm font-semibold text-slate-900">
                {editingId ? 'Edit Pelanggan' : 'Tambah Pelanggan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded"
                aria-label="Tutup modal pelanggan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Andi Wijaya"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <input
                    id="cust-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="cust-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email (Opsional)
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.id"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cust-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan / Preferensi
                </label>
                <textarea
                  id="cust-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferensi pesanan, alamat kirim, dll."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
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
                  {editingId ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
