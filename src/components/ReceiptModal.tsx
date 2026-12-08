import { Check, Copy, MessageCircle, Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BusinessProfile, Customer, SaleTransaction } from '../types/business';
import {
  buildWhatsAppUrl,
  formatDateTimeID,
  formatRupiah,
  normalizeWhatsAppNumber,
} from '../utils/format';
import { ProductThumbnail } from './ProductThumbnail';

interface ReceiptModalProps {
  sale: SaleTransaction | null;
  profile: BusinessProfile;
  customers?: Customer[];
  onClose: () => void;
}

export function ReceiptModal({ sale, profile, customers = [], onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const [waPhone, setWaPhone] = useState('');

  useEffect(() => {
    if (!sale) {
      setWaPhone('');
      return;
    }
    const matchedCustomer = sale.customerId
      ? customers.find((c) => c.id === sale.customerId)
      : undefined;
    setWaPhone(sale.customerPhone || matchedCustomer?.phone || '');
  }, [sale, customers]);

  if (!sale) return null;

  const buildPlainTextReceipt = () => {
    const lines: string[] = [
      `*${profile.name}*`,
      profile.address || '',
      profile.phone ? `Telp: ${profile.phone}` : '',
      '--------------------------------',
      `No: ${sale.id}`,
      `Tanggal: ${formatDateTimeID(sale.createdAt)}`,
      `Pelanggan: ${sale.customerName}`,
      `Pembayaran: ${sale.paymentMethod}`,
      '--------------------------------',
      ...sale.items.map(
        (item) =>
          `${item.name} (${item.qty} ${item.unit} x ${formatRupiah(item.price)}) = ${formatRupiah(
            item.price * item.qty
          )}`
      ),
      '--------------------------------',
      `Subtotal: ${formatRupiah(sale.subtotal)}`,
    ];
    if (sale.discount > 0) lines.push(`Diskon: -${formatRupiah(sale.discount)}`);
    if (sale.tax > 0) lines.push(`Pajak: ${formatRupiah(sale.tax)}`);
    lines.push(`*Total: ${formatRupiah(sale.total)}*`);
    lines.push(`Dibayar: ${formatRupiah(sale.amountPaid)}`);
    if (sale.change > 0) lines.push(`Kembalian: ${formatRupiah(sale.change)}`);
    if (sale.notes) lines.push(`Catatan: ${sale.notes}`);
    lines.push('--------------------------------');
    lines.push(profile.receiptFooter || 'Terima kasih.');
    return lines.filter(Boolean).join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const receiptText = buildPlainTextReceipt();
  const normalizedWa = normalizeWhatsAppNumber(waPhone);
  const whatsappUrl = buildWhatsAppUrl(waPhone, receiptText);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-md max-h-[90vh] bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
          <h2 id="receipt-modal-title" className="text-sm font-semibold text-slate-900">
            Struk Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            aria-label="Tutup struk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex-1 min-h-0 overflow-y-auto bg-slate-50">
          <div
            id="printable-receipt"
            className="bg-white border border-slate-200 rounded-md p-5 font-mono text-xs text-slate-800 space-y-4"
          >
            <div className="text-center space-y-1 pb-3 border-b border-dashed border-slate-300">
              {profile.logoUrl && (
                <ProductThumbnail
                  src={profile.logoUrl}
                  alt={`Logo ${profile.name}`}
                  fit="contain"
                  className="w-12 h-12 rounded mx-auto mb-1.5 bg-white"
                />
              )}
              <p className="text-sm font-semibold text-slate-900 font-sans">{profile.name}</p>
              {profile.address && <p className="text-[11px] text-slate-500 font-sans">{profile.address}</p>}
              {profile.phone && <p className="text-[11px] text-slate-500">{profile.phone}</p>}
            </div>

            <div className="space-y-1 text-[11px] pb-3 border-b border-dashed border-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">No. Struk</span>
                <span className="font-medium text-slate-900 tabular-nums">{sale.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Waktu</span>
                <span className="tabular-nums">{formatDateTimeID(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan</span>
                <span className="font-sans">{sale.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Metode</span>
                <span className="font-sans">{sale.paymentMethod}</span>
              </div>
            </div>

            <div className="space-y-2 pb-3 border-b border-dashed border-slate-300">
              {sale.items.map((item) => (
                <div key={item.productId} className="space-y-0.5">
                  <p className="font-sans font-medium text-slate-900">{item.name}</p>
                  <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>
                      {item.qty} {item.unit} × {formatRupiah(item.price)}
                    </span>
                    <span className="text-slate-900 font-medium">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-[11px] tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatRupiah(sale.subtotal)}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Diskon</span>
                  <span>-{formatRupiah(sale.discount)}</span>
                </div>
              )}
              {sale.tax > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Pajak</span>
                  <span>{formatRupiah(sale.tax)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Total</span>
                <span>{formatRupiah(sale.total)}</span>
              </div>
              <div className="flex justify-between text-slate-600 pt-1">
                <span>Dibayar</span>
                <span>{formatRupiah(sale.amountPaid)}</span>
              </div>
              {sale.change > 0 && (
                <div className="flex justify-between text-slate-900 font-medium">
                  <span>Kembalian</span>
                  <span>{formatRupiah(sale.change)}</span>
                </div>
              )}
            </div>

            {sale.notes && (
              <div className="pt-2 border-t border-dashed border-slate-300 text-[11px] font-sans text-slate-600">
                Catatan: {sale.notes}
              </div>
            )}

            <div className="pt-3 border-t border-dashed border-slate-300 text-center text-[11px] font-sans text-slate-500">
              {profile.receiptFooter || 'Terima kasih atas kunjungan Anda.'}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-slate-200 space-y-2 shrink-0">
          <label htmlFor="receipt-wa-phone" className="block text-xs font-medium text-slate-700">
            Kirim Struk ke WhatsApp Customer
          </label>
          <div className="flex items-center gap-2">
            <input
              id="receipt-wa-phone"
              type="tel"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="No. WA (contoh: 08123456789)"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-700"
            />
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {normalizedWa ? 'Kirim via WA' : 'Buka WhatsApp'}
            </a>
          </div>
          {normalizedWa ? (
            <p className="text-[11px] text-emerald-700 font-mono tabular-nums">
              Tujuan WhatsApp: +{normalizedWa}
            </p>
          ) : waPhone.trim().length > 0 ? (
            <p className="text-[11px] text-amber-700">
              Masukkan minimal 8 digit nomor WhatsApp yang valid.
            </p>
          ) : (
            <p className="text-[11px] text-slate-500">
              Isi nomor WA untuk kirim langsung ke customer, atau klik Buka WhatsApp untuk pilih kontak.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin ke Clipboard' : 'Salin Teks Struk'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}
