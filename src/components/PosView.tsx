import { Maximize2, Minus, Plus, QrCode, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  BusinessProfile,
  Customer,
  PaymentMethod,
  Product,
  SaleItem,
  SaleTransaction,
} from '../types/business';
import { formatRupiah } from '../utils/format';
import { ProductThumbnail } from './ProductThumbnail';

interface PosViewProps {
  products: Product[];
  customers: Customer[];
  profile: BusinessProfile;
  onCompleteSale: (payload: {
    items: SaleItem[];
    discount: number;
    tax: number;
    paymentMethod: PaymentMethod;
    amountPaid: number;
    customerId: string | null;
    customerName: string;
    customerPhone?: string;
    notes: string;
  }) => SaleTransaction;
  onShowReceipt: (sale: SaleTransaction) => void;
  onGoToProducts: () => void;
}

const QRIS_IMAGE_URL = '/assets/aistudio/IMG-20261116-WA0053_830a2d32.jpg';

export function PosView({
  products,
  customers,
  profile,
  onCompleteSale,
  onShowReceipt,
  onGoToProducts,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [qrisModalOpen, setQrisModalOpen] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['Semua', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'Semua' || p.category === selectedCategory;
      const matchQuery =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, search, selectedCategory]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const addToCart = (product: Product) => {
    setErrorMsg('');
    if (product.trackStock && product.stock <= 0) {
      setErrorMsg(`Stok ${product.name} sedang habis.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (product.trackStock && existing.qty >= product.stock) {
          setErrorMsg(`Maksimal stok ${product.name} tersisa ${product.stock} ${product.unit}.`);
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          price: product.price,
          cost: product.cost,
          qty: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setErrorMsg('');
    const prod = productMap.get(productId);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (prod && prod.trackStock && nextQty > prod.stock) {
            setErrorMsg(`Stok ${prod.name} hanya tersisa ${prod.stock} ${prod.unit}.`);
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((x): x is SaleItem => x !== null)
    );
  };

  const setCartQtyDirect = (productId: string, rawVal: string) => {
    setErrorMsg('');
    const parsed = Math.floor(Number(rawVal));
    if (Number.isNaN(parsed) || parsed < 1) return;
    const prod = productMap.get(productId);
    if (prod && prod.trackStock && parsed > prod.stock) {
      setErrorMsg(`Stok ${prod.name} hanya tersisa ${prod.stock} ${prod.unit}.`);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, qty: parsed } : item))
    );
  };

  const updateCartItemPrice = (productId: string, rawVal: string) => {
    const parsed = Math.max(0, Number(rawVal) || 0);
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, price: parsed } : item))
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );

  const discount = Math.min(
    subtotal,
    Math.max(0, Number(discountInput.replace(/\D/g, '')) || 0)
  );
  const taxableBase = Math.max(0, subtotal - discount);
  const tax = Math.round((taxableBase * (profile.taxRate || 0)) / 100);
  const total = taxableBase + tax;

  const parsedPaid = Number(amountPaidInput.replace(/\D/g, '')) || 0;
  const effectivePaid = paymentMethod === 'Tunai' ? (amountPaidInput === '' ? total : parsedPaid) : total;
  const change = paymentMethod === 'Tunai' ? Math.max(0, effectivePaid - total) : 0;

  const handleCheckout = () => {
    if (cart.length === 0) {
      setErrorMsg('Tambahkan minimal satu produk atau layanan ke keranjang.');
      return;
    }
    if (paymentMethod === 'Tunai' && effectivePaid < total) {
      setErrorMsg('Nominal uang tunai kurang dari total tagihan.');
      return;
    }

    const customer = customers.find((c) => c.id === selectedCustomerId) ?? null;
    const transaction = onCompleteSale({
      items: cart,
      discount,
      tax,
      paymentMethod,
      amountPaid: effectivePaid,
      customerId: customer ? customer.id : null,
      customerName: customer ? customer.name : 'Pelanggan Umum',
      customerPhone: customerPhoneInput.trim(),
      notes: notes.trim(),
    });

    setCart([]);
    setDiscountInput('0');
    setAmountPaidInput('');
    setNotes('');
    setSelectedCustomerId('');
    setCustomerPhoneInput('');
    setErrorMsg('');
    onShowReceipt(transaction);
  };

  const quickCashAmounts = useMemo(() => {
    if (total <= 0) return [];
    const candidates = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, 100000, 200000];
    return Array.from(new Set(candidates.filter((v) => v >= total))).slice(0, 4);
  }, [total]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Catalog Area */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama produk, layanan, atau kode SKU..."
              aria-label="Cari produk di kasir"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Belum ada produk atau layanan</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tambahkan produk atau layanan Anda terlebih dahulu agar dapat dipilih di layar kasir.
            </p>
            <button
              type="button"
              onClick={onGoToProducts}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
            >
              Tambah Produk Sekarang
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">Produk tidak ditemukan</p>
            <p className="text-xs text-slate-500">Coba ubah kata kunci pencarian atau pilih kategori lain.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.trackStock && product.stock <= 0;
              const lowStock = product.trackStock && product.stock > 0 && product.stock <= product.minStock;
              const inCartQty = cart.find((c) => c.productId === product.id)?.qty ?? 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`text-left bg-white border rounded-lg p-3.5 transition-colors flex flex-col justify-between gap-2.5 ${
                    outOfStock
                      ? 'border-slate-200 opacity-55 cursor-not-allowed'
                      : inCartQty > 0
                        ? 'border-teal-700 bg-teal-50/20 hover:bg-teal-50/40'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <ProductThumbnail
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full aspect-[4/3] rounded-md border border-slate-200"
                    iconSize="md"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{product.category} · {product.sku}</span>
                      {inCartQty > 0 && (
                        <span className="font-mono font-semibold text-teal-700 tabular-nums shrink-0">
                          {inCartQty} di keranjang
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                      {product.name}
                    </p>
                  </div>

                  <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                        {product.flexiblePrice ? 'Menyesuaikan' : formatRupiah(product.price)}
                      </p>
                      <p className="text-[11px] text-slate-500">per {product.unit}</p>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        outOfStock
                          ? 'text-red-600 font-medium'
                          : lowStock
                            ? 'text-amber-600 font-medium'
                            : 'text-slate-500'
                      }`}
                    >
                      {!product.trackStock
                        ? 'Layanan'
                        : outOfStock
                          ? 'Habis'
                          : `Sisa ${product.stock}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Order Summary / Checkout Panel */}
      <aside className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden sticky top-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">Keranjang Transaksi</h2>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setErrorMsg('');
              }}
              className="text-xs text-slate-500 hover:text-red-600 transition-colors"
            >
              Kosongkan
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200 max-h-[280px] overflow-y-auto">
          {cart.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className="text-sm font-medium text-slate-800">Keranjang masih kosong</p>
              <p className="text-xs text-slate-500">
                Klik produk atau layanan di sebelah kiri untuk menambahkan ke pesanan.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const prod = productMap.get(item.productId);
              const isFlexible = prod?.flexiblePrice;

              return (
                <div key={item.productId} className="px-5 py-3 flex items-center justify-between gap-3">
                  <ProductThumbnail
                    src={item.imageUrl ?? prod?.imageUrl}
                    alt={item.name}
                    className="w-9 h-9 rounded-md border border-slate-200"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                    {isFlexible ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">Rp</span>
                        <input
                          type="number"
                          min={0}
                          value={item.price === 0 ? '' : item.price}
                          placeholder="Isi harga"
                          onChange={(e) => updateCartItemPrice(item.productId, e.target.value)}
                          aria-label={`Harga satuan ${item.name}`}
                          className="w-24 px-2 py-0.5 text-xs font-mono tabular-nums border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                        />
                        <span className="text-[11px] text-slate-500">/ {item.unit}</span>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {formatRupiah(item.price)} / {item.unit}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -1)}
                      aria-label={`Kurangi ${item.name}`}
                      className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md text-slate-600 hover:bg-slate-50"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) => setCartQtyDirect(item.productId, e.target.value)}
                      aria-label={`Jumlah ${item.name}`}
                      className="w-12 h-7 text-center text-xs font-mono font-semibold tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, 1)}
                      aria-label={`Tambah ${item.name}`}
                      className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md text-slate-600 hover:bg-slate-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label={`Hapus ${item.name}`}
                      className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-red-600 ml-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Checkout Details */}
        <div className="p-5 border-t border-slate-200 space-y-4 bg-slate-50/50">
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pos-customer" className="block text-xs font-medium text-slate-700 mb-1">
                  Pelanggan
                </label>
                <select
                  id="pos-customer"
                  value={selectedCustomerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedCustomerId(nextId);
                    const found = customers.find((c) => c.id === nextId);
                    setCustomerPhoneInput(found?.phone ?? '');
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                >
                  <option value="">Pelanggan Umum (Walk-in)</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pos-customer-wa" className="block text-xs font-medium text-slate-700 mb-1">
                  No. WhatsApp (Struk WA)
                </label>
                <input
                  id="pos-customer-wa"
                  type="tel"
                  value={customerPhoneInput}
                  onChange={(e) => setCustomerPhoneInput(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pos-discount" className="block text-xs font-medium text-slate-700 mb-1">
                  Diskon (Rp)
                </label>
                <input
                  id="pos-discount"
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label htmlFor="pos-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Pesanan
                </label>
                <input
                  id="pos-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opsional..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Metode Pembayaran
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['QRIS', 'Tunai', 'Transfer Bank', 'Kartu'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      paymentMethod === method
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'QRIS' && (
              <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <QrCode className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      QRIS JAJANAN FOSMECH
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrisModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100/70 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Perbesar QR
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setQrisModalOpen(true)}
                  className="w-full flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded hover:border-teal-700 transition-colors text-left"
                >
                  <img
                    src={QRIS_IMAGE_URL}
                    alt="QR Code QRIS JAJANAN FOSMECH"
                    className="w-16 h-20 object-contain rounded bg-white border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-slate-900">
                      Tunjukkan QRIS ke pelanggan
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Ketuk gambar untuk memperbesar kode QR saat pembayaran.
                    </p>
                    <p className="text-[11px] font-mono text-slate-600">
                      NMID: ID1026636324166
                    </p>
                  </div>
                </button>
              </div>
            )}

            {paymentMethod === 'Tunai' && (
              <div className="space-y-2">
                <label htmlFor="pos-cash" className="block text-xs font-medium text-slate-700">
                  Uang Tunai Diterima (Rp)
                </label>
                <input
                  id="pos-cash"
                  type="number"
                  min={0}
                  value={amountPaidInput}
                  onChange={(e) => setAmountPaidInput(e.target.value)}
                  placeholder={`Pas (${total})`}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
                />
                {quickCashAmounts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {quickCashAmounts.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountPaidInput(String(amt))}
                        className="px-2 py-1 text-[11px] font-mono tabular-nums bg-white border border-slate-200 rounded hover:border-teal-700 text-slate-700"
                      >
                        {formatRupiah(amt)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Totals Summary */}
          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono">{formatRupiah(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Diskon</span>
                <span className="font-mono text-red-600">-{formatRupiah(discount)}</span>
              </div>
            )}
            {profile.taxRate > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Pajak ({profile.taxRate}%)</span>
                <span className="font-mono">{formatRupiah(tax)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
              <span className="text-sm font-semibold text-slate-900">Total Tagihan</span>
              <span className="text-lg font-bold text-slate-900 font-mono">
                {formatRupiah(total)}
              </span>
            </div>
            {paymentMethod === 'Tunai' && change > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium pt-0.5">
                <span>Kembalian</span>
                <span className="font-mono">{formatRupiah(change)}</span>
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleCheckout}
            disabled={cart.length === 0}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Selesaikan Transaksi &amp; Buat Struk
          </button>
        </div>
      </aside>

      {qrisModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qris-modal-title"
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-teal-700" />
                <h2 id="qris-modal-title" className="text-sm font-semibold text-slate-900">
                  Scan QRIS Pembayaran
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setQrisModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
                aria-label="Tutup QRIS"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto bg-slate-50 flex flex-col items-center gap-3">
              {total > 0 && (
                <div className="w-full bg-white border border-slate-200 rounded-md px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-xs text-slate-600">Total Tagihan</span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {formatRupiah(total)}
                  </span>
                </div>
              )}

              <div className="w-full bg-white border border-slate-200 rounded-md p-2 flex justify-center">
                <img
                  src={QRIS_IMAGE_URL}
                  alt="QR Code QRIS JAJANAN FOSMECH"
                  className="w-full max-h-[56vh] object-contain rounded"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 bg-white flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setQrisModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
              >
                Tutup
              </button>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQrisModalOpen(false);
                    handleCheckout();
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
                >
                  Lunas &amp; Buat Struk
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
