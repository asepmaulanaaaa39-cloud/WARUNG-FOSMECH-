import { AlertTriangle, ArrowRight, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CASH_DENOMINATIONS,
  type CashDrawerAccount,
  type CashflowEntry,
  type NavSection,
  type Product,
  type SaleTransaction,
} from '../types/business';
import {
  formatDateTimeID,
  formatDayShortID,
  formatRupiah,
  formatShortRupiah,
  toLocalDateKey,
} from '../utils/format';

interface OverviewViewProps {
  sales: SaleTransaction[];
  cashflow: CashflowEntry[];
  cashDrawers: CashDrawerAccount[];
  products: Product[];
  onNavigate: (section: NavSection) => void;
  onInspectReceipt: (sale: SaleTransaction) => void;
}

type DateRangeKey = 'today' | '7d' | '30d' | 'all';

export function OverviewView({
  sales,
  cashflow,
  cashDrawers,
  products,
  onNavigate,
  onInspectReceipt,
}: OverviewViewProps) {
  const [range, setRange] = useState<DateRangeKey>('7d');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const rangeStart = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    if (range === 'today') return now.getTime();
    if (range === '7d') {
      now.setDate(now.getDate() - 6);
      return now.getTime();
    }
    if (range === '30d') {
      now.setDate(now.getDate() - 29);
      return now.getTime();
    }
    return 0;
  }, [range]);

  const filteredSales = useMemo(
    () => sales.filter((s) => new Date(s.createdAt).getTime() >= rangeStart),
    [sales, rangeStart]
  );

  const filteredCashflow = useMemo(
    () => cashflow.filter((c) => new Date(c.date).getTime() >= rangeStart),
    [cashflow, rangeStart]
  );

  const metrics = useMemo(() => {
    const totalRevenue = filteredCashflow
      .filter((c) => c.type === 'income')
      .reduce((sum, c) => sum + c.amount, 0);
    const totalExpense = filteredCashflow
      .filter((c) => c.type === 'expense')
      .reduce((sum, c) => sum + c.amount, 0);
    const netCashflow = totalRevenue - totalExpense;
    const totalOrders = filteredSales.length;
    const avgBasket =
      totalOrders > 0
        ? filteredSales.reduce((sum, s) => sum + s.total, 0) / totalOrders
        : 0;

    return {
      totalRevenue,
      totalExpense,
      netCashflow,
      totalOrders,
      avgBasket,
    };
  }, [filteredCashflow, filteredSales]);

  const dailySeries = useMemo(() => {
    const days: { key: string; label: string; income: number; expense: number }[] = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      days.push({
        key: toLocalDateKey(d),
        label: formatDayShortID(d),
        income: 0,
        expense: 0,
      });
    }

    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const entry of cashflow) {
      const target = dayMap.get(toLocalDateKey(entry.date));
      if (!target) continue;
      if (entry.type === 'income') target.income += entry.amount;
      else target.expense += entry.amount;
    }

    return days;
  }, [cashflow]);

  const maxDailyValue = useMemo(() => {
    const peak = Math.max(
      ...dailySeries.map((d) => Math.max(d.income, d.expense)),
      100000
    );
    return peak * 1.15;
  }, [dailySeries]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.trackStock && p.stock <= p.minStock)
        .sort((a, b) => a.stock - b.stock),
    [products]
  );

  const topProducts = useMemo(() => {
    const tally = new Map<string, { name: string; qty: number; revenue: number; unit: string }>();
    for (const sale of filteredSales) {
      for (const item of sale.items) {
        const existing = tally.get(item.productId) ?? {
          name: item.name,
          qty: 0,
          revenue: 0,
          unit: item.unit,
        };
        existing.qty += item.qty;
        existing.revenue += item.price * item.qty;
        tally.set(item.productId, existing);
      }
    }
    return Array.from(tally.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredSales]);

  const recentSales = useMemo(() => sales.slice(0, 6), [sales]);

  const drawerSummaries = useMemo(() => {
    const rows = cashDrawers.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      total: CASH_DENOMINATIONS.reduce(
        (sum, denom) => sum + denom * (d.counts[denom] || 0),
        0
      ),
    }));
    const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);
    return { rows, grandTotal };
  }, [cashDrawers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Ringkasan Performa Bisnis
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau arus kas masuk, pengeluaran operasional, dan status persediaan secara langsung.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start sm:self-auto"
          role="group"
          aria-label="Filter rentang waktu"
        >
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
              { id: 'all', label: 'Semua' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRange(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                range === tab.id
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-column flat KPI grid with hairline dividers */}
      <section
        aria-label="Ringkasan metrik utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatRupiah(metrics.totalRevenue)}
          </p>
          <p className="text-xs text-slate-500">
            Dari penjualan &amp; kas masuk
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatRupiah(metrics.totalExpense)}
          </p>
          <p className="text-xs text-slate-500">
            Bahan baku &amp; biaya operasional
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Arus Kas Bersih</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              metrics.netCashflow >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatRupiah(metrics.netCashflow)}
          </p>
          <p className="text-xs text-slate-500">
            {metrics.netCashflow >= 0 ? 'Surplus pada periode ini' : 'Defisit pada periode ini'}
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Transaksi Penjualan</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {metrics.totalOrders}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Rata-rata {formatRupiah(metrics.avgBasket)} / nota
          </p>
        </div>
      </section>

      {/* Physical Cash Summary Bar */}
      {drawerSummaries.rows.length > 0 && (
        <section
          aria-label="Ringkasan kas fisik"
          className="bg-white border border-slate-200 rounded-lg overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Ringkasan Kas Fisik (Pecahan Uang)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total gabungan seluruh kas fisik saat ini:{' '}
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(drawerSummaries.grandTotal)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Hitung Pecahan Kas
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {drawerSummaries.rows.map((drawer) => (
              <div key={drawer.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{drawer.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{drawer.description}</p>
                </div>
                <p className="text-sm font-semibold font-mono text-slate-900 tabular-nums shrink-0">
                  {formatRupiah(drawer.total)}
                </p>
              </div>
            ))}
            <div className="px-5 py-3.5 flex items-center justify-between gap-4 bg-slate-50/70">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">TOTAL KESELURUHAN</p>
                <p className="text-[11px] text-slate-500 truncate">Gabungan seluruh dompet kas</p>
              </div>
              <p className="text-sm font-bold font-mono text-teal-700 tabular-nums shrink-0">
                {formatRupiah(drawerSummaries.grandTotal)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main Analytics + Stock Alerts Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* 7-Day Cashflow Bar Chart */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pemasukan vs Pengeluaran (7 Hari Terakhir)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Arahkan kursor ke batang grafik untuk melihat nominal harian
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" aria-hidden="true" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="pt-5">
            <div className="relative h-56 flex items-end justify-between gap-2 sm:gap-4 pt-6 pb-2 border-b border-slate-200">
              {/* Horizontal reference guidelines */}
              <div className="absolute inset-x-0 top-6 bottom-2 pointer-events-none flex flex-col justify-between">
                {[1, 0.5, 0].map((ratio) => (
                  <div key={ratio} className="flex items-center gap-2 w-full">
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 w-14 text-right shrink-0">
                      {formatShortRupiah(maxDailyValue * ratio)}
                    </span>
                    <div className="flex-1 border-t border-dashed border-slate-200" />
                  </div>
                ))}
              </div>

              <div className="relative z-10 flex-1 pl-16 h-full grid grid-cols-7 gap-2 sm:gap-4 items-end">
                {dailySeries.map((day, idx) => {
                  const incHeight = Math.max(2, Math.round((day.income / maxDailyValue) * 100));
                  const expHeight = Math.max(2, Math.round((day.expense / maxDailyValue) * 100));
                  const isHovered = hoveredDayIndex === idx;

                  return (
                    <div
                      key={day.key}
                      onMouseEnter={() => setHoveredDayIndex(idx)}
                      onMouseLeave={() => setHoveredDayIndex(null)}
                      className="relative h-full flex flex-col justify-end items-center group cursor-pointer"
                    >
                      {isHovered && (
                        <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white px-2.5 py-1.5 rounded-md text-[11px] font-mono tabular-nums whitespace-nowrap pointer-events-none">
                          <div className="font-sans font-medium text-slate-200 mb-0.5">{day.label}</div>
                          <div>Masuk: {formatRupiah(day.income)}</div>
                          <div>Keluar: {formatRupiah(day.expense)}</div>
                        </div>
                      )}
                      <div className="w-full max-w-[44px] h-full flex items-end justify-center gap-1">
                        <div
                          style={{ height: `${day.income === 0 ? 2 : incHeight}%` }}
                          className={`w-1/2 rounded-t-xs transition-opacity duration-150 ${
                            day.income === 0 ? 'bg-slate-100' : 'bg-teal-700'
                          } ${isHovered ? 'opacity-90' : 'opacity-100'}`}
                        />
                        <div
                          style={{ height: `${day.expense === 0 ? 2 : expHeight}%` }}
                          className={`w-1/2 rounded-t-xs transition-opacity duration-150 ${
                            day.expense === 0 ? 'bg-slate-100' : 'bg-slate-300'
                          } ${isHovered ? 'opacity-80' : 'opacity-100'}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pl-16 grid grid-cols-7 gap-2 sm:gap-4 pt-2">
              {dailySeries.map((day) => (
                <div
                  key={day.key}
                  className="text-center text-[11px] text-slate-500 font-mono tabular-nums truncate"
                >
                  {day.label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Low Stock Alert Panel */}
        <section className="bg-white border border-slate-200 rounded-lg flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Peringatan Stok</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lowStockProducts.length} item perlu restock segera
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Kelola Stok
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-200">
            {products.length === 0 ? (
              <div className="p-6 text-center space-y-1">
                <p className="text-sm font-medium text-slate-900">Belum ada produk</p>
                <p className="text-xs text-slate-500">
                  Tambahkan produk di menu Produk &amp; Stok untuk mulai memantau persediaan.
                </p>
              </div>
            ) : lowStockProducts.length === 0 ? (
              <div className="p-6 text-center space-y-1">
                <p className="text-sm font-medium text-slate-900">Semua stok aman</p>
                <p className="text-xs text-slate-500">
                  Tidak ada produk di bawah batas minimum saat ini.
                </p>
              </div>
            ) : (
              lowStockProducts.slice(0, 5).map((item) => {
                const isOut = item.stock === 0;
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.sku} · Min. {item.minStock} {item.unit}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium font-mono tabular-nums ${
                          isOut ? 'text-red-600' : 'text-amber-600'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {isOut ? 'Habis' : `${item.stock} ${item.unit}`}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Transactions & Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Transaksi Penjualan Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Buka Kasir
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentSales.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900">Belum ada transaksi penjualan</p>
              <p className="text-xs text-slate-500">
                Catat penjualan pertama Anda melalui menu Kasir untuk melihat riwayat transaksi.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors"
              >
                Mulai Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">No. Nota</th>
                    <th className="py-2.5 px-4">Waktu</th>
                    <th className="py-2.5 px-4">Pelanggan</th>
                    <th className="py-2.5 px-4">Metode</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-5 text-right">Struk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {recentSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-slate-50 transition-colors h-11">
                      <td className="py-2 px-5 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        <div>{sale.id}</div>
                        {sale.createdByName && (
                          <div className="font-sans text-[10px] font-normal text-slate-400">
                            Oleh: {sale.createdByName}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-4 text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                        {formatDateTimeID(sale.createdAt)}
                      </td>
                      <td className="py-2 px-4 text-slate-800 truncate max-w-[160px]">
                        {sale.customerName}
                      </td>
                      <td className="py-2 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {sale.paymentMethod}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(sale.total)}
                      </td>
                      <td className="py-2 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectReceipt(sale)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Lihat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Produk &amp; Layanan Terlaris</h2>
            <p className="text-xs text-slate-500 mt-0.5">Berdasarkan nilai penjualan periode terpilih</p>
          </div>

          {topProducts.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className="text-sm font-medium text-slate-900">Belum ada data penjualan</p>
              <p className="text-xs text-slate-500">
                Produk terlaris akan tampil setelah ada transaksi selesai.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {topProducts.map((item, idx) => (
                <div
                  key={item.name}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-slate-400 w-5 shrink-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Terjual {item.qty} {item.unit}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatRupiah(item.revenue)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
