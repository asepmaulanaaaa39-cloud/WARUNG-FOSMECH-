import { Download, Edit3, Minus, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Product } from '../types/business';
import { downloadCSV, formatRupiah } from '../utils/format';
import { compressImageFile } from '../utils/image';
import { ProductThumbnail } from './ProductThumbnail';

interface ProductsViewProps {
  products: Product[];
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct: (id: string, updates: Partial<Product>) => void;
  onDeleteProduct: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
}

type StockFilter = 'all' | 'safe' | 'low' | 'out';

interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  price: string;
  cost: string;
  stock: string;
  initialStock: string;
  minStock: string;
  unit: string;
  trackStock: boolean;
  flexiblePrice: boolean;
  imageUrl: string;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Umum',
  price: '',
  cost: '',
  stock: '10',
  initialStock: '10',
  minStock: '3',
  unit: 'pcs',
  trackStock: true,
  flexiblePrice: false,
  imageUrl: '',
};

export function ProductsView({
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAdjustStock,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const summary = useMemo(() => {
    const totalSku = products.length;
    const lowCount = products.filter((p) => p.trackStock && p.stock > 0 && p.stock <= p.minStock).length;
    const outCount = products.filter((p) => p.trackStock && p.stock <= 0).length;
    const inventoryValue = products.reduce(
      (sum, p) => (p.trackStock ? sum + p.cost * p.stock : sum),
      0
    );
    return { totalSku, lowCount, outCount, inventoryValue };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      if (!matchQuery) return false;
      if (stockFilter === 'all') return true;
      if (stockFilter === 'out') return p.trackStock && p.stock <= 0;
      if (stockFilter === 'low') return p.trackStock && p.stock > 0 && p.stock <= p.minStock;
      return !p.trackStock || p.stock > p.minStock;
    });
  }, [products, search, stockFilter]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      sku: `PRD-${String(products.length + 1).padStart(3, '0')}`,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: String(product.price),
      cost: String(product.cost),
      stock: String(product.stock),
      initialStock: String(product.initialStock ?? product.stock),
      minStock: String(product.minStock),
      unit: product.unit,
      trackStock: product.trackStock,
      flexiblePrice: Boolean(product.flexiblePrice),
      imageUrl: product.imageUrl || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file, 480, 0.8);
      setForm((f) => ({ ...f, imageUrl: dataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memproses foto produk.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const price = Number(form.price);
    const cost = Number(form.cost) || 0;
    const stock = Math.max(0, Number(form.stock) || 0);
    const initialStock = Math.max(0, Number(form.initialStock) || stock);
    const minStock = Math.max(0, Number(form.minStock) || 0);

    if (!form.name.trim()) {
      setFormError('Nama produk atau layanan wajib diisi.');
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setFormError('Harga jual harus berupa angka valid.');
      return;
    }

    const trimmedImageUrl = form.imageUrl.trim();
    if (trimmedImageUrl.length > 120000) {
      setFormError('Ukuran foto terlalu besar untuk disimpan. Gunakan foto lain atau URL lebih pendek.');
      return;
    }

    const payload: Omit<Product, 'id'> = {
      sku: form.sku.trim() || `PRD-${Date.now().toString().slice(-3)}`,
      name: form.name.trim(),
      category: form.category.trim() || 'Umum',
      price,
      cost,
      stock: form.trackStock ? stock : 999,
      initialStock: form.trackStock ? initialStock : undefined,
      minStock: form.trackStock ? minStock : 0,
      unit: form.unit.trim() || 'pcs',
      trackStock: form.trackStock,
      flexiblePrice: form.flexiblePrice,
      imageUrl: editingId ? trimmedImageUrl : trimmedImageUrl || undefined,
    };

    if (editingId) {
      onUpdateProduct(editingId, payload);
    } else {
      onAddProduct(payload);
    }
    setModalOpen(false);
  };

  const handleExportReport = () => {
    downloadCSV(
      `laporan-produk-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Nama Barang', 'Kategori', 'Harga Asli (Rp)', 'Harga Jual (Rp)', 'Keuntungan / Unit (Rp)', 'Jumlah Barang', 'Sisa', 'Terjual'],
      filteredProducts.map((p) => {
        const init = p.trackStock ? (p.initialStock ?? p.stock) : 0;
        const sold = p.trackStock ? Math.max(0, init - p.stock) : 0;
        return [
          p.sku,
          p.name,
          p.category,
          p.cost,
          p.flexiblePrice ? 'Menyesuaikan' : p.price,
          p.flexiblePrice ? 'Menyesuaikan' : Number((p.price - p.cost).toFixed(2)),
          p.trackStock ? init : '-',
          p.trackStock ? p.stock : '-',
          p.trackStock ? sold : '-',
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Katalog Produk &amp; Inventaris
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Atur harga jual, harga modal (HPP), dan pantau stok barang secara real-time.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportReport}
            disabled={filteredProducts.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Laporan (CSV)
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Produk / Layanan
          </button>
        </div>
      </div>

      {/* Flat 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Item Katalog</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-slate-900">
            {summary.totalSku}
          </p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Nilai Modal Stok</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(summary.inventoryValue)}
          </p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Stok Menipis</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-amber-600">
            {summary.lowCount}
          </p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-slate-500">Stok Habis</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-red-600">
            {summary.outCount}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, atau kategori..."
            aria-label="Cari produk"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
          />
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start md:self-auto"
          role="group"
          aria-label="Filter status stok"
        >
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'safe', label: 'Stok Aman' },
              { id: 'low', label: 'Menipis' },
              { id: 'out', label: 'Habis' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStockFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                stockFilter === tab.id
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {products.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Katalog masih kosong</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Tambahkan produk fisik atau layanan jasa yang Anda jual beserta harga jual dan modalnya.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
            >
              Tambah Item Pertama
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <p className="text-sm font-medium text-slate-900">Tidak ada produk yang cocok</p>
            <p className="text-xs text-slate-500">Ubah kata kunci pencarian atau filter status stok.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-2 w-14">Foto</th>
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-4">Nama Barang / Layanan</th>
                  <th className="py-2.5 px-4">Kategori</th>
                  <th className="py-2.5 px-4 text-right">Harga Asli</th>
                  <th className="py-2.5 px-4 text-right">Harga Jual</th>
                  <th className="py-2.5 px-4 text-right">Keuntungan</th>
                  <th className="py-2.5 px-4 text-right">Jml Awal</th>
                  <th className="py-2.5 px-4 text-right">Sisa Stok</th>
                  <th className="py-2.5 px-4 text-right">Terjual</th>
                  <th className="py-2.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredProducts.map((p) => {
                  const profit = p.price - p.cost;
                  const initStock = p.trackStock ? (p.initialStock ?? p.stock) : 0;
                  const soldQty = p.trackStock ? Math.max(0, initStock - p.stock) : 0;
                  const isOut = p.trackStock && p.stock <= 0;
                  const isLow = p.trackStock && p.stock > 0 && p.stock <= p.minStock;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors h-14">
                      <td className="py-2 pl-5 pr-2">
                        <ProductThumbnail
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-10 h-10 rounded-md border border-slate-200"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="py-2 px-4 font-medium text-slate-900 max-w-[230px] truncate">
                        {p.name}
                      </td>
                      <td className="py-2 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {p.category}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {p.trackStock ? formatRupiah(p.cost) : '-'}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {p.flexiblePrice ? 'Menyesuaikan' : formatRupiah(p.price)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                        {!p.trackStock || p.flexiblePrice ? 'Menyesuaikan' : formatRupiah(profit)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {p.trackStock ? initStock : '-'}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        {!p.trackStock ? (
                          <span className="text-xs text-slate-500">Layanan</span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAdjustStock(p.id, -1)}
                              aria-label={`Kurangi stok ${p.name}`}
                              className="w-6 h-6 inline-flex items-center justify-center border border-slate-200 rounded text-slate-500 hover:bg-slate-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span
                              className={`min-w-[54px] text-right font-mono text-xs tabular-nums ${
                                isOut
                                  ? 'text-red-600 font-semibold'
                                  : isLow
                                    ? 'text-amber-600 font-semibold'
                                    : 'text-slate-900'
                              }`}
                            >
                              {isOut ? 'Habis' : `${p.stock} ${p.unit}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustStock(p.id, 1)}
                              aria-label={`Tambah stok ${p.name}`}
                              className="w-6 h-6 inline-flex items-center justify-center border border-slate-200 rounded text-slate-500 hover:bg-slate-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {p.trackStock ? soldQty : '-'}
                      </td>
                      <td className="py-2 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={`Edit ${p.name}`}
                            className="p-1 text-slate-500 hover:text-teal-700 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(p.id)}
                            aria-label={`Hapus ${p.name}`}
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

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="product-modal-title" className="text-sm font-semibold text-slate-900">
                {editingId ? 'Edit Produk / Layanan' : 'Tambah Produk / Layanan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded"
                aria-label="Tutup formulir produk"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* Product Photo Uploader */}
              <div className="flex items-start gap-4 pb-3 border-b border-slate-200">
                <ProductThumbnail
                  src={form.imageUrl}
                  alt={form.name || 'Preview foto produk'}
                  className="w-20 h-20 rounded-md border border-slate-200"
                  iconSize="md"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Foto Produk
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingPhoto ? 'Memproses...' : form.imageUrl ? 'Ganti Foto' : 'Unggah Foto'}
                    </button>
                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, imageUrl: '' }))}
                        className="px-2.5 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-md hover:bg-red-50"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                    onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                    placeholder="Atau tempel link URL gambar (opsional)..."
                    aria-label="URL foto produk"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="prd-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Produk / Layanan
                  </label>
                  <input
                    id="prd-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Contoh: Pulpen Gel 0,5mm Hitam"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="prd-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    Kode SKU
                  </label>
                  <input
                    id="prd-sku"
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prd-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <input
                    id="prd-category"
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Kopi / Pakaian / Jasa"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="prd-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Satuan
                  </label>
                  <input
                    id="prd-unit"
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    placeholder="pcs / cup / kg / jam"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prd-price" className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Jual (Rp)
                  </label>
                  <input
                    id="prd-price"
                    type="number"
                    min={0}
                    required
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="prd-cost" className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Asli / Modal (Rp)
                  </label>
                  <input
                    id="prd-cost"
                    type="number"
                    min={0}
                    step="any"
                    value={form.cost}
                    onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="pt-1 space-y-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.trackStock}
                    onChange={(e) => setForm((f) => ({ ...f, trackStock: e.target.checked }))}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  Lacak jumlah stok fisik (nonaktifkan untuk layanan print/fotocopy/jilid)
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.flexiblePrice}
                    onChange={(e) => setForm((f) => ({ ...f, flexiblePrice: e.target.checked }))}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  Harga menyesuaikan saat transaksi (misal: Cetak Foto)
                </label>
              </div>

              {form.trackStock && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="prd-init-stock" className="block text-xs font-medium text-slate-700 mb-1">
                      Jumlah Awal
                    </label>
                    <input
                      id="prd-init-stock"
                      type="number"
                      min={0}
                      value={form.initialStock}
                      onChange={(e) => setForm((f) => ({ ...f, initialStock: e.target.value }))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prd-stock" className="block text-xs font-medium text-slate-700 mb-1">
                      Sisa Stok
                    </label>
                    <input
                      id="prd-stock"
                      type="number"
                      min={0}
                      value={form.stock}
                      onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prd-min-stock" className="block text-xs font-medium text-slate-700 mb-1">
                      Batas Min.
                    </label>
                    <input
                      id="prd-min-stock"
                      type="number"
                      min={0}
                      value={form.minStock}
                      onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              )}

              {formError && (
                <p className="text-xs text-red-600 font-medium" role="alert">
                  {formError}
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
                  {editingId ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
