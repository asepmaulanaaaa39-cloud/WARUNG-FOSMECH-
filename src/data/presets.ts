import type {
  BusinessState,
  BusinessType,
  CashDrawerAccount,
  CashflowEntry,
  Customer,
  Product,
  SaleTransaction,
} from '../types/business';

function daysAgoIso(daysAgo: number, hour = 11, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const DEFAULT_AM93_LOGO_URL = '/assets/aistudio/IMG-20260512-WA0040_3__b7dad4f0.jpg';

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  'atk-print': 'ATK & Percetakan (AM93PRINTING)',
  kuliner: 'Kuliner & F&B',
  retail: 'Retail & Toko',
  jasa: 'Jasa & Layanan',
};

export function createPresetState(type: BusinessType): BusinessState {
  if (type === 'atk-print') {
    const imgBlackPen = '/src/assets/images/black_gel_pen_1796389978905.jpg';
    const imgColorPen = '/src/assets/images/blue_red_pens_1796389979226.jpg';
    const imgLiquidTipex = '/src/assets/images/liquid_correction_pen_1796389979827.jpg';
    const imgTapeTipex = '/src/assets/images/correction_tape_roller_1796389980109.jpg';
    const imgPrintSheets = '/src/assets/images/print_hvs_sheets_1796389980514.jpg';
    const imgPhotoBind = '/src/assets/images/photo_print_binding_1796389980529.jpg';

    const products: Product[] = [
      // ATK Items (Row 4 - 18)
      { id: 'atk-1', sku: 'ATK-01', name: 'KOKORO 003 GEL HT 0,5', category: 'Alat Tulis (ATK)', price: 7000, cost: 5583.33, stock: 5, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-2', sku: 'ATK-02', name: 'JOYKO GP-265SNDL 0,5', category: 'Alat Tulis (ATK)', price: 3500, cost: 2333.33, stock: 4, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-3', sku: 'ATK-04', name: 'KENKO MYCLIP HT 0,5', category: 'Alat Tulis (ATK)', price: 4500, cost: 3500, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-4', sku: 'ATK-05', name: 'KENKO SNOW GEL HT 0,5', category: 'Alat Tulis (ATK)', price: 5000, cost: 4000, stock: 0, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-5', sku: 'ATK-08', name: 'JOYKO GP-265 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2850, stock: 1, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-6', sku: 'ATK-09', name: 'JOYKO GP-265 0,5 BL', category: 'Alat Tulis (ATK)', price: 4000, cost: 2850, stock: 10, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgColorPen },
      { id: 'atk-7', sku: 'ATK-10', name: 'JOYKO GP-265 0,5 RD', category: 'Alat Tulis (ATK)', price: 4000, cost: 2850, stock: 13, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgColorPen },
      { id: 'atk-8', sku: 'ATK-11', name: 'JOYKO GP-3787 HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1416.67, stock: 5, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-9', sku: 'ATK-12', name: 'JOYKO TIP X CAIR CF-P235', category: 'Alat Tulis (ATK)', price: 3000, cost: 1750, stock: 4, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgLiquidTipex },
      { id: 'atk-10', sku: 'ATK-13', name: 'JOYKO BP 338 VOKUS HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1416.67, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-11', sku: 'ATK-14', name: 'JOYKO GP-419 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2000, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-12', sku: 'ATK-15', name: 'JOYKO 100NDL 0,5 HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1500, stock: 10, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-13', sku: 'ATK-16', name: 'KENKO EASY KLIK 0,5 HT', category: 'Alat Tulis (ATK)', price: 4000, cost: 2500, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-14', sku: 'ATK-17', name: 'KENKO K-80CL 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2500, stock: 9, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-15', sku: 'ATK-18', name: 'TIPE X JENIA CT-003 5MM*12M', category: 'Alat Tulis (ATK)', price: 6000, cost: 4000, stock: 4, initialStock: 6, minStock: 2, unit: 'pcs', trackStock: true, imageUrl: imgTapeTipex },

      // Scan / Print / Fotocopy Services (Row 20 - 26)
      { id: 'prt-1', sku: 'PRT-01', name: 'HVS KOSONG', category: 'Scan / Print / Fotocopy', price: 400, cost: 150, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-2', sku: 'PRT-02', name: 'HITAM PUTIH', category: 'Scan / Print / Fotocopy', price: 500, cost: 180, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-3', sku: 'PRT-03', name: 'SEMI BERWARNA', category: 'Scan / Print / Fotocopy', price: 1000, cost: 350, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-4', sku: 'PRT-04', name: 'BERWARNA TIDAK FULL', category: 'Scan / Print / Fotocopy', price: 1500, cost: 500, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-5', sku: 'PRT-05', name: 'BERWARNA FULL', category: 'Scan / Print / Fotocopy', price: 2000, cost: 750, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-6', sku: 'PRT-06', name: 'CETAK FOTO (Menyesuaikan)', category: 'Scan / Print / Fotocopy', price: 3000, cost: 1000, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, flexiblePrice: true, imageUrl: imgPhotoBind },
      { id: 'prt-7', sku: 'PRT-07', name: 'JILID', category: 'Scan / Print / Fotocopy', price: 2000, cost: 700, stock: 999, minStock: 0, unit: 'paket', trackStock: false, imageUrl: imgPhotoBind },
    ];

    const sales: SaleTransaction[] = [
      {
        id: 'TRX-AM003',
        createdAt: daysAgoIso(0, 10, 30),
        items: [
          { productId: 'atk-1', sku: 'ATK-01', name: 'KOKORO 003 GEL HT 0,5', unit: 'pcs', price: 7000, cost: 5583.33, qty: 7 },
          { productId: 'atk-2', sku: 'ATK-02', name: 'JOYKO GP-265SNDL 0,5', unit: 'pcs', price: 3500, cost: 2333.33, qty: 8 },
          { productId: 'atk-9', sku: 'ATK-12', name: 'JOYKO TIP X CAIR CF-P235', unit: 'pcs', price: 3000, cost: 1750, qty: 8 },
        ],
        subtotal: 101000,
        discount: 0,
        tax: 0,
        total: 101000,
        totalCost: 71749.95,
        paymentMethod: 'Tunai',
        amountPaid: 101000,
        change: 0,
        customerId: null,
        customerName: 'Rekap Penjualan ATK',
        notes: 'Penjualan pulpen & tip-x sesuai laporan stok',
      },
      {
        id: 'TRX-AM002',
        createdAt: daysAgoIso(1, 14, 15),
        items: [
          { productId: 'atk-4', sku: 'ATK-05', name: 'KENKO SNOW GEL HT 0,5', unit: 'pcs', price: 5000, cost: 4000, qty: 12 },
          { productId: 'atk-5', sku: 'ATK-08', name: 'JOYKO GP-265 0,5 HT', unit: 'pcs', price: 3500, cost: 2850, qty: 11 },
          { productId: 'atk-6', sku: 'ATK-09', name: 'JOYKO GP-265 0,5 BL', unit: 'pcs', price: 4000, cost: 2850, qty: 2 },
        ],
        subtotal: 106500,
        discount: 0,
        tax: 0,
        total: 106500,
        totalCost: 85050,
        paymentMethod: 'QRIS',
        amountPaid: 106500,
        change: 0,
        customerId: null,
        customerName: 'Rekap Penjualan ATK',
        notes: 'Penjualan alat tulis sesuai laporan stok',
      },
      {
        id: 'TRX-AM001',
        createdAt: daysAgoIso(2, 11, 20),
        items: [
          { productId: 'atk-8', sku: 'ATK-11', name: 'JOYKO GP-3787 HT', unit: 'pcs', price: 2500, cost: 1416.67, qty: 7 },
          { productId: 'atk-12', sku: 'ATK-15', name: 'JOYKO 100NDL 0,5 HT', unit: 'pcs', price: 2500, cost: 1500, qty: 2 },
          { productId: 'atk-14', sku: 'ATK-17', name: 'KENKO K-80CL 0,5 HT', unit: 'pcs', price: 3500, cost: 2500, qty: 3 },
          { productId: 'atk-15', sku: 'ATK-18', name: 'TIPE X JENIA CT-003 5MM*12M', unit: 'pcs', price: 6000, cost: 4000, qty: 2 },
        ],
        subtotal: 45000,
        discount: 0,
        tax: 0,
        total: 45000,
        totalCost: 28416.69,
        paymentMethod: 'Tunai',
        amountPaid: 50000,
        change: 5000,
        customerId: null,
        customerName: 'Rekap Penjualan ATK',
        notes: '',
      },
    ];

    const cashflow: CashflowEntry[] = [
      {
        id: 'CF-SALDO-AWAL',
        date: '2026-12-02T08:00:00.000Z',
        type: 'income',
        category: 'Saldo Awal',
        description: 'Saldo awal KAS AM93PROJECT',
        amount: 2149000,
        paymentMethod: 'Tunai',
        wallet: 'AM93PROJECT',
      },
      ...sales.map((s) => ({
        id: `CF-${s.id}`,
        date: s.createdAt,
        type: 'income' as const,
        category: 'Penjualan ATK',
        description: `Penjualan ${s.id} (${s.customerName})`,
        amount: s.total,
        paymentMethod: s.paymentMethod,
        wallet: 'AM93PRINTING',
        referenceId: s.id,
      })),
      { id: 'CF-MODAL-1', date: daysAgoIso(5, 9, 0), type: 'expense', category: 'Modal Print', description: 'TINTA 4 WARNA (4 BOTOL)', amount: 400000, paymentMethod: 'Tunai', wallet: 'AM93PRINTING' },
      { id: 'CF-MODAL-2', date: daysAgoIso(5, 9, 10), type: 'expense', category: 'Modal Print', description: 'KERTAS HVS (1 KALI REVIL)', amount: 40000, paymentMethod: 'Tunai', wallet: 'AM93PRINTING' },
      { id: 'CF-MODAL-3', date: daysAgoIso(5, 9, 20), type: 'expense', category: 'Modal Print', description: 'JILID (1 PAKET)', amount: 100000, paymentMethod: 'Tunai', wallet: 'AM93PRINTING' },
      { id: 'CF-MODAL-4', date: daysAgoIso(5, 9, 30), type: 'expense', category: 'Modal Print', description: 'KERTAS FOTO (1 PAKET)', amount: 30000, paymentMethod: 'Tunai', wallet: 'AM93PRINTING' },
    ];

    const cashDrawers: CashDrawerAccount[] = [
      {
        id: 'am93bank',
        name: 'KAS AM93BANK',
        description: 'Kas simpanan / brankas utama',
        counts: {
          100000: 9,
          50000: 20,
          20000: 2,
          10000: 8,
          5000: 4,
          2000: 5,
          1000: 0,
          500: 1,
        },
        updatedAt: '2026-12-02T08:00:00.000Z',
      },
      {
        id: 'am93printing',
        name: 'KAS AM93PRINTING',
        description: 'Kas laci operasional toko & kasir',
        counts: {
          100000: 0,
          50000: 0,
          20000: 1,
          10000: 2,
          5000: 8,
          2000: 3,
          1000: 7,
          500: 11,
        },
        updatedAt: '2026-12-02T08:00:00.000Z',
      },
    ];

    return {
      profile: {
        name: 'AM93PRINTING',
        type: 'atk-print',
        address: '',
        phone: '',
        taxRate: 0,
        receiptFooter: 'Terima kasih telah berbelanja & mencetak di AM93PRINTING.',
        logoUrl: DEFAULT_AM93_LOGO_URL,
      },
      products,
      customers: [],
      sales,
      cashflow,
      cashDrawers,
    };
  }

  if (type === 'retail') {
    const products: Product[] = [
      { id: 'prd-r1', sku: 'RTL-001', name: 'Kemeja Linen Lengan Pendek', category: 'Pakaian', price: 185000, cost: 110000, stock: 24, minStock: 6, unit: 'pcs', trackStock: true },
      { id: 'prd-r2', sku: 'RTL-002', name: 'Celana Chino Reguler', category: 'Pakaian', price: 225000, cost: 135000, stock: 16, minStock: 5, unit: 'pcs', trackStock: true },
      { id: 'prd-r3', sku: 'RTL-003', name: 'Tas Kanvas Harian', category: 'Aksesoris', price: 145000, cost: 82000, stock: 4, minStock: 5, unit: 'pcs', trackStock: true },
      { id: 'prd-r4', sku: 'RTL-004', name: 'Topi Baseball Katun', category: 'Aksesoris', price: 89000, cost: 45000, stock: 19, minStock: 5, unit: 'pcs', trackStock: true },
      { id: 'prd-r5', sku: 'RTL-005', name: 'Kaos Polos Combed 24s', category: 'Pakaian', price: 79000, cost: 42000, stock: 42, minStock: 10, unit: 'pcs', trackStock: true },
      { id: 'prd-r6', sku: 'RTL-006', name: 'Dompet Kulit Sintetis', category: 'Aksesoris', price: 120000, cost: 64000, stock: 0, minStock: 4, unit: 'pcs', trackStock: true },
    ];

    const customers: Customer[] = [
      { id: 'cust-r1', name: 'Budi Santoso', phone: '0812-8834-1120', email: 'budi.santoso@email.id', notes: 'Ukuran baju L, prefer warna netral', createdAt: daysAgoIso(14) },
      { id: 'cust-r2', name: 'Sari Wulandari', phone: '0856-9120-4455', email: 'sari.w@email.id', notes: 'Pelanggan tetap bulanan', createdAt: daysAgoIso(10) },
      { id: 'cust-r3', name: 'Dimas Pratama', phone: '0813-7741-9023', email: 'dimas.p@email.id', notes: 'Reseller kecil', createdAt: daysAgoIso(6) },
    ];

    const sales: SaleTransaction[] = [
      {
        id: 'TRX-2401',
        createdAt: daysAgoIso(0, 10, 15),
        items: [
          { productId: 'prd-r1', sku: 'RTL-001', name: 'Kemeja Linen Lengan Pendek', unit: 'pcs', price: 185000, cost: 110000, qty: 2 },
          { productId: 'prd-r4', sku: 'RTL-004', name: 'Topi Baseball Katun', unit: 'pcs', price: 89000, cost: 45000, qty: 1 },
        ],
        subtotal: 459000,
        discount: 0,
        tax: 0,
        total: 459000,
        totalCost: 265000,
        paymentMethod: 'QRIS',
        amountPaid: 459000,
        change: 0,
        customerId: 'cust-r1',
        customerName: 'Budi Santoso',
        notes: '',
      },
      {
        id: 'TRX-2400',
        createdAt: daysAgoIso(1, 15, 40),
        items: [
          { productId: 'prd-r2', sku: 'RTL-002', name: 'Celana Chino Reguler', unit: 'pcs', price: 225000, cost: 135000, qty: 2 },
          { productId: 'prd-r5', sku: 'RTL-005', name: 'Kaos Polos Combed 24s', unit: 'pcs', price: 79000, cost: 42000, qty: 3 },
        ],
        subtotal: 687000,
        discount: 20000,
        tax: 0,
        total: 667000,
        totalCost: 396000,
        paymentMethod: 'Transfer Bank',
        amountPaid: 667000,
        change: 0,
        customerId: 'cust-r3',
        customerName: 'Dimas Pratama',
        notes: 'Diskon pembelian grosir kecil',
      },
      {
        id: 'TRX-2399',
        createdAt: daysAgoIso(3, 13, 10),
        items: [
          { productId: 'prd-r3', sku: 'RTL-003', name: 'Tas Kanvas Harian', unit: 'pcs', price: 145000, cost: 82000, qty: 2 },
        ],
        subtotal: 290000,
        discount: 0,
        tax: 0,
        total: 290000,
        totalCost: 164000,
        paymentMethod: 'Tunai',
        amountPaid: 300000,
        change: 10000,
        customerId: 'cust-r2',
        customerName: 'Sari Wulandari',
        notes: '',
      },
      {
        id: 'TRX-2398',
        createdAt: daysAgoIso(5, 16, 25),
        items: [
          { productId: 'prd-r1', sku: 'RTL-001', name: 'Kemeja Linen Lengan Pendek', unit: 'pcs', price: 185000, cost: 110000, qty: 3 },
        ],
        subtotal: 555000,
        discount: 0,
        tax: 0,
        total: 555000,
        totalCost: 330000,
        paymentMethod: 'QRIS',
        amountPaid: 555000,
        change: 0,
        customerId: null,
        customerName: 'Pelanggan Umum',
        notes: '',
      },
    ];

    const cashflow: CashflowEntry[] = [
      ...sales.map((s) => ({
        id: `CF-${s.id}`,
        date: s.createdAt,
        type: 'income' as const,
        category: 'Penjualan',
        description: `Penjualan ${s.id} (${s.customerName})`,
        amount: s.total,
        paymentMethod: s.paymentMethod,
        referenceId: s.id,
      })),
      { id: 'CF-EXP-1', date: daysAgoIso(2, 9, 0), type: 'expense', category: 'Kulakan Stok', description: 'Restock Kemeja Linen & Kaos Polos', amount: 850000, paymentMethod: 'Transfer Bank' },
      { id: 'CF-EXP-2', date: daysAgoIso(4, 14, 0), type: 'expense', category: 'Operasional', description: 'Kemasan paper bag & plastik packing', amount: 145000, paymentMethod: 'Tunai' },
    ];

    return {
      profile: {
        name: 'Toko Sandang Raya',
        type: 'retail',
        address: 'Jl. Merdeka No. 48, Bandung',
        phone: '0812-2000-4890',
        taxRate: 0,
        receiptFooter: 'Barang yang sudah dibeli dapat ditukar maks. 3 hari dengan struk asli.',
      },
      products,
      customers,
      sales,
      cashflow,
      cashDrawers: [
        {
          id: 'laci-kasir',
          name: 'Kas Laci Toko',
          description: 'Uang tunai operasional laci kasir',
          counts: { 100000: 2, 50000: 4, 20000: 5, 10000: 5, 5000: 6, 2000: 5, 1000: 5, 500: 2 },
          updatedAt: new Date().toISOString(),
        },
      ],
    };
  }

  if (type === 'jasa') {
    const products: Product[] = [
      { id: 'prd-j1', sku: 'JSA-001', name: 'Cuci Setrika Reguler (2 Hari)', category: 'Laundry Kiloan', price: 8000, cost: 2800, stock: 999, minStock: 0, unit: 'kg', trackStock: false },
      { id: 'prd-j2', sku: 'JSA-002', name: 'Cuci Setrika Kilat (6 Jam)', category: 'Laundry Kiloan', price: 15000, cost: 4500, stock: 999, minStock: 0, unit: 'kg', trackStock: false },
      { id: 'prd-j3', sku: 'JSA-003', name: 'Cuci Bedcover Besar', category: 'Satuan', price: 45000, cost: 12000, stock: 999, minStock: 0, unit: 'pcs', trackStock: false },
      { id: 'prd-j4', sku: 'JSA-004', name: 'Deep Clean Sepatu Sneakers', category: 'Perawatan Sepatu', price: 55000, cost: 15000, stock: 999, minStock: 0, unit: 'pasang', trackStock: false },
      { id: 'prd-j5', sku: 'JSA-005', name: 'Deterjen Cair Khusus 1L', category: 'Produk Tambahan', price: 32000, cost: 19000, stock: 8, minStock: 5, unit: 'botol', trackStock: true },
      { id: 'prd-j6', sku: 'JSA-006', name: 'Parfum Pakaian Sakura 250ml', category: 'Produk Tambahan', price: 25000, cost: 13000, stock: 3, minStock: 5, unit: 'botol', trackStock: true },
    ];

    const customers: Customer[] = [
      { id: 'cust-j1', name: 'Rina Kusuma', phone: '0818-4421-9001', email: 'rina.k@email.id', notes: 'Alergi pewangi terlalu menyengat', createdAt: daysAgoIso(18) },
      { id: 'cust-j2', name: 'Hendro Wijaya', phone: '0812-3319-7780', email: 'hendro.w@email.id', notes: 'Langganan antar-jemput setiap Senin', createdAt: daysAgoIso(12) },
    ];

    const sales: SaleTransaction[] = [
      {
        id: 'TRX-3102',
        createdAt: daysAgoIso(0, 9, 45),
        items: [
          { productId: 'prd-j1', sku: 'JSA-001', name: 'Cuci Setrika Reguler (2 Hari)', unit: 'kg', price: 8000, cost: 2800, qty: 6 },
          { productId: 'prd-j3', sku: 'JSA-003', name: 'Cuci Bedcover Besar', unit: 'pcs', price: 45000, cost: 12000, qty: 1 },
        ],
        subtotal: 93000,
        discount: 0,
        tax: 0,
        total: 93000,
        totalCost: 28800,
        paymentMethod: 'QRIS',
        amountPaid: 93000,
        change: 0,
        customerId: 'cust-j1',
        customerName: 'Rina Kusuma',
        notes: 'Ambil besok sore',
      },
      {
        id: 'TRX-3101',
        createdAt: daysAgoIso(2, 14, 20),
        items: [
          { productId: 'prd-j2', sku: 'JSA-002', name: 'Cuci Setrika Kilat (6 Jam)', unit: 'kg', price: 15000, cost: 4500, qty: 5 },
          { productId: 'prd-j4', sku: 'JSA-004', name: 'Deep Clean Sepatu Sneakers', unit: 'pasang', price: 55000, cost: 15000, qty: 2 },
        ],
        subtotal: 185000,
        discount: 0,
        tax: 0,
        total: 185000,
        totalCost: 52500,
        paymentMethod: 'Tunai',
        amountPaid: 200000,
        change: 15000,
        customerId: 'cust-j2',
        customerName: 'Hendro Wijaya',
        notes: '',
      },
      {
        id: 'TRX-3100',
        createdAt: daysAgoIso(4, 11, 15),
        items: [
          { productId: 'prd-j4', sku: 'JSA-004', name: 'Deep Clean Sepatu Sneakers', unit: 'pasang', price: 55000, cost: 15000, qty: 3 },
        ],
        subtotal: 165000,
        discount: 0,
        tax: 0,
        total: 165000,
        totalCost: 45000,
        paymentMethod: 'Transfer Bank',
        amountPaid: 165000,
        change: 0,
        customerId: null,
        customerName: 'Pelanggan Umum',
        notes: '',
      },
    ];

    const cashflow: CashflowEntry[] = [
      ...sales.map((s) => ({
        id: `CF-${s.id}`,
        date: s.createdAt,
        type: 'income' as const,
        category: 'Penjualan Jasa',
        description: `Order ${s.id} (${s.customerName})`,
        amount: s.total,
        paymentMethod: s.paymentMethod,
        referenceId: s.id,
      })),
      { id: 'CF-EXP-J1', date: daysAgoIso(3, 10, 0), type: 'expense', category: 'Bahan Habis Pakai', description: 'Deterjen & pewangi literan 20L', amount: 240000, paymentMethod: 'Tunai' },
      { id: 'CF-EXP-J2', date: daysAgoIso(5, 16, 0), type: 'expense', category: 'Listrik & Air', description: 'Token listrik mesin pengering', amount: 200000, paymentMethod: 'QRIS' },
    ];

    return {
      profile: {
        name: 'Klinik Bersih Express',
        type: 'jasa',
        address: 'Jl. Diponegoro No. 17, Surabaya',
        phone: '0813-5500-2190',
        taxRate: 0,
        receiptFooter: 'Cek kembali barang Anda saat pengambilan. Klaim maksimal 1x24 jam.',
      },
      products,
      customers,
      sales,
      cashflow,
      cashDrawers: [
        {
          id: 'laci-kasir',
          name: 'Kas Laci Outlet',
          description: 'Uang tunai operasional kasir',
          counts: { 100000: 1, 50000: 3, 20000: 4, 10000: 5, 5000: 6, 2000: 5, 1000: 4, 500: 2 },
          updatedAt: new Date().toISOString(),
        },
      ],
    };
  }

  // Default: Kuliner & F&B
  const products: Product[] = [
    { id: 'prd-1', sku: 'KOP-001', name: 'Es Kopi Susu Gula Aren', category: 'Kopi', price: 22000, cost: 8500, stock: 45, minStock: 10, unit: 'cup', trackStock: true },
    { id: 'prd-2', sku: 'KOP-002', name: 'Americano Dingin', category: 'Kopi', price: 18000, cost: 6000, stock: 38, minStock: 10, unit: 'cup', trackStock: true },
    { id: 'prd-3', sku: 'KOP-003', name: 'Caramel Macchiato', category: 'Kopi', price: 28000, cost: 11000, stock: 22, minStock: 8, unit: 'cup', trackStock: true },
    { id: 'prd-4', sku: 'NON-001', name: 'Matcha Latte Uji', category: 'Non-Kopi', price: 26000, cost: 10500, stock: 6, minStock: 8, unit: 'cup', trackStock: true },
    { id: 'prd-5', sku: 'NON-002', name: 'Teh Tarik Rempah', category: 'Non-Kopi', price: 19000, cost: 6500, stock: 29, minStock: 8, unit: 'cup', trackStock: true },
    { id: 'prd-6', sku: 'MKN-001', name: 'Croissant Mentega', category: 'Makanan', price: 24000, cost: 12000, stock: 4, minStock: 6, unit: 'pcs', trackStock: true },
    { id: 'prd-7', sku: 'MKN-002', name: 'Toast Kaya & Keju', category: 'Makanan', price: 25000, cost: 11500, stock: 18, minStock: 5, unit: 'porsi', trackStock: true },
    { id: 'prd-8', sku: 'MKN-003', name: 'Pisang Goreng Wijen', category: 'Makanan', price: 20000, cost: 8000, stock: 0, minStock: 5, unit: 'porsi', trackStock: true },
  ];

  const customers: Customer[] = [
    { id: 'cust-1', name: 'Andi Wijaya', phone: '0812-3456-7890', email: 'andi.wijaya@email.id', notes: 'Suka es kopi less sugar', createdAt: daysAgoIso(15) },
    { id: 'cust-2', name: 'Nadia Putri', phone: '0857-2231-8900', email: 'nadia.putri@email.id', notes: 'Pesan untuk tim kantor tiap Jumat', createdAt: daysAgoIso(9) },
    { id: 'cust-3', name: 'Fajar Ramadhan', phone: '0813-9012-4432', email: 'fajar.r@email.id', notes: 'Member langganan pagi', createdAt: daysAgoIso(4) },
  ];

  const sales: SaleTransaction[] = [
    {
      id: 'TRX-1046',
      createdAt: daysAgoIso(0, 10, 20),
      items: [
        { productId: 'prd-1', sku: 'KOP-001', name: 'Es Kopi Susu Gula Aren', unit: 'cup', price: 22000, cost: 8500, qty: 3 },
        { productId: 'prd-6', sku: 'MKN-001', name: 'Croissant Mentega', unit: 'pcs', price: 24000, cost: 12000, qty: 2 },
      ],
      subtotal: 114000,
      discount: 0,
      tax: 0,
      total: 114000,
      totalCost: 49500,
      paymentMethod: 'QRIS',
      amountPaid: 114000,
      change: 0,
      customerId: 'cust-1',
      customerName: 'Andi Wijaya',
      notes: 'Less sugar 2 cup',
    },
    {
      id: 'TRX-1045',
      createdAt: daysAgoIso(0, 8, 50),
      items: [
        { productId: 'prd-2', sku: 'KOP-002', name: 'Americano Dingin', unit: 'cup', price: 18000, cost: 6000, qty: 2 },
        { productId: 'prd-7', sku: 'MKN-002', name: 'Toast Kaya & Keju', unit: 'porsi', price: 25000, cost: 11500, qty: 1 },
      ],
      subtotal: 61000,
      discount: 0,
      tax: 0,
      total: 61000,
      totalCost: 23500,
      paymentMethod: 'Tunai',
      amountPaid: 100000,
      change: 39000,
      customerId: 'cust-3',
      customerName: 'Fajar Ramadhan',
      notes: '',
    },
    {
      id: 'TRX-1044',
      createdAt: daysAgoIso(1, 14, 15),
      items: [
        { productId: 'prd-1', sku: 'KOP-001', name: 'Es Kopi Susu Gula Aren', unit: 'cup', price: 22000, cost: 8500, qty: 8 },
        { productId: 'prd-4', sku: 'NON-001', name: 'Matcha Latte Uji', unit: 'cup', price: 26000, cost: 10500, qty: 4 },
      ],
      subtotal: 280000,
      discount: 15000,
      tax: 0,
      total: 265000,
      totalCost: 110000,
      paymentMethod: 'Transfer Bank',
      amountPaid: 265000,
      change: 0,
      customerId: 'cust-2',
      customerName: 'Nadia Putri',
      notes: 'Pesanan rapat kantor',
    },
    {
      id: 'TRX-1043',
      createdAt: daysAgoIso(2, 16, 40),
      items: [
        { productId: 'prd-3', sku: 'KOP-003', name: 'Caramel Macchiato', unit: 'cup', price: 28000, cost: 11000, qty: 4 },
        { productId: 'prd-5', sku: 'NON-002', name: 'Teh Tarik Rempah', unit: 'cup', price: 19000, cost: 6500, qty: 3 },
      ],
      subtotal: 169000,
      discount: 0,
      tax: 0,
      total: 169000,
      totalCost: 63500,
      paymentMethod: 'QRIS',
      amountPaid: 169000,
      change: 0,
      customerId: null,
      customerName: 'Pelanggan Umum',
      notes: '',
    },
    {
      id: 'TRX-1042',
      createdAt: daysAgoIso(4, 11, 10),
      items: [
        { productId: 'prd-1', sku: 'KOP-001', name: 'Es Kopi Susu Gula Aren', unit: 'cup', price: 22000, cost: 8500, qty: 5 },
        { productId: 'prd-7', sku: 'MKN-002', name: 'Toast Kaya & Keju', unit: 'porsi', price: 25000, cost: 11500, qty: 3 },
      ],
      subtotal: 185000,
      discount: 0,
      tax: 0,
      total: 185000,
      totalCost: 77000,
      paymentMethod: 'Tunai',
      amountPaid: 200000,
      change: 15000,
      customerId: 'cust-1',
      customerName: 'Andi Wijaya',
      notes: '',
    },
    {
      id: 'TRX-1041',
      createdAt: daysAgoIso(5, 13, 30),
      items: [
        { productId: 'prd-2', sku: 'KOP-002', name: 'Americano Dingin', unit: 'cup', price: 18000, cost: 6000, qty: 6 },
        { productId: 'prd-6', sku: 'MKN-001', name: 'Croissant Mentega', unit: 'pcs', price: 24000, cost: 12000, qty: 4 },
      ],
      subtotal: 204000,
      discount: 0,
      tax: 0,
      total: 204000,
      totalCost: 84000,
      paymentMethod: 'QRIS',
      amountPaid: 204000,
      change: 0,
      customerId: null,
      customerName: 'Pelanggan Umum',
      notes: '',
    },
  ];

  const cashflow: CashflowEntry[] = [
    ...sales.map((s) => ({
      id: `CF-${s.id}`,
      date: s.createdAt,
      type: 'income' as const,
      category: 'Penjualan',
      description: `Penjualan ${s.id} (${s.customerName})`,
      amount: s.total,
      paymentMethod: s.paymentMethod,
      referenceId: s.id,
    })),
    {
      id: 'CF-EXP-1',
      date: daysAgoIso(1, 8, 30),
      type: 'expense',
      category: 'Bahan Baku',
      description: 'Biji kopi arabika 3kg & susu UHT 2 karton',
      amount: 420000,
      paymentMethod: 'Transfer Bank',
    },
    {
      id: 'CF-EXP-2',
      date: daysAgoIso(3, 10, 0),
      type: 'expense',
      category: 'Operasional',
      description: 'Cup plastik, sedotan & kemasan take-away',
      amount: 135000,
      paymentMethod: 'Tunai',
    },
    {
      id: 'CF-EXP-3',
      date: daysAgoIso(5, 9, 0),
      type: 'expense',
      category: 'Listrik & Internet',
      description: 'Tagihan Wi-Fi & listrik kedai',
      amount: 180000,
      paymentMethod: 'QRIS',
    },
  ];

  return {
    profile: {
      name: 'Kopi Seduh Nusantara',
      type: 'kuliner',
      address: 'Jl. Kemang Selatan No. 12, Jakarta Selatan',
      phone: '0812-9900-1234',
      taxRate: 0,
      receiptFooter: 'Terima kasih sudah berkunjung! Kritik & saran hubungi WhatsApp kami.',
    },
    products,
    customers,
    sales,
    cashflow,
    cashDrawers: [
      {
        id: 'laci-kasir',
        name: 'Kas Laci Utama',
        description: 'Uang tunai operasional kasir',
        counts: { 100000: 2, 50000: 4, 20000: 3, 10000: 5, 5000: 8, 2000: 5, 1000: 5, 500: 4 },
        updatedAt: new Date().toISOString(),
      },
    ],
  };
}

export function createAm93CatalogOnlyState(): BusinessState {
  const imgBlackPen = '/src/assets/images/black_gel_pen_1796389978905.jpg';
  const imgColorPen = '/src/assets/images/blue_red_pens_1796389979226.jpg';
  const imgLiquidTipex = '/src/assets/images/liquid_correction_pen_1796389979827.jpg';
  const imgTapeTipex = '/src/assets/images/correction_tape_roller_1796389980109.jpg';
  const imgPrintSheets = '/src/assets/images/print_hvs_sheets_1796389980514.jpg';
  const imgPhotoBind = '/src/assets/images/photo_print_binding_1796389980529.jpg';

  return {
    profile: {
      name: 'AM93PRINTING',
      type: 'atk-print',
      address: '',
      phone: '',
      taxRate: 0,
      receiptFooter: 'Terima kasih telah berbelanja & mencetak di AM93PRINTING.',
      logoUrl: DEFAULT_AM93_LOGO_URL,
    },
    products: [
      { id: 'atk-1', sku: 'ATK-01', name: 'KOKORO 003 GEL HT 0,5', category: 'Alat Tulis (ATK)', price: 7000, cost: 5583.33, stock: 5, initialStock: 5, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-2', sku: 'ATK-02', name: 'JOYKO GP-265SNDL 0,5', category: 'Alat Tulis (ATK)', price: 3500, cost: 2333.33, stock: 4, initialStock: 4, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-3', sku: 'ATK-04', name: 'KENKO MYCLIP HT 0,5', category: 'Alat Tulis (ATK)', price: 4500, cost: 3500, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-4', sku: 'ATK-05', name: 'KENKO SNOW GEL HT 0,5', category: 'Alat Tulis (ATK)', price: 5000, cost: 4000, stock: 0, initialStock: 0, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-5', sku: 'ATK-08', name: 'JOYKO GP-265 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2850, stock: 1, initialStock: 1, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-6', sku: 'ATK-09', name: 'JOYKO GP-265 0,5 BL', category: 'Alat Tulis (ATK)', price: 4000, cost: 2850, stock: 10, initialStock: 10, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgColorPen },
      { id: 'atk-7', sku: 'ATK-10', name: 'JOYKO GP-265 0,5 RD', category: 'Alat Tulis (ATK)', price: 4000, cost: 2850, stock: 13, initialStock: 13, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgColorPen },
      { id: 'atk-8', sku: 'ATK-11', name: 'JOYKO GP-3787 HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1416.67, stock: 5, initialStock: 5, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-9', sku: 'ATK-12', name: 'JOYKO TIP X CAIR CF-P235', category: 'Alat Tulis (ATK)', price: 3000, cost: 1750, stock: 4, initialStock: 4, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgLiquidTipex },
      { id: 'atk-10', sku: 'ATK-13', name: 'JOYKO BP 338 VOKUS HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1416.67, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-11', sku: 'ATK-14', name: 'JOYKO GP-419 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2000, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-12', sku: 'ATK-15', name: 'JOYKO 100NDL 0,5 HT', category: 'Alat Tulis (ATK)', price: 2500, cost: 1500, stock: 10, initialStock: 10, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-13', sku: 'ATK-16', name: 'KENKO EASY KLIK 0,5 HT', category: 'Alat Tulis (ATK)', price: 4000, cost: 2500, stock: 12, initialStock: 12, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-14', sku: 'ATK-17', name: 'KENKO K-80CL 0,5 HT', category: 'Alat Tulis (ATK)', price: 3500, cost: 2500, stock: 9, initialStock: 9, minStock: 3, unit: 'pcs', trackStock: true, imageUrl: imgBlackPen },
      { id: 'atk-15', sku: 'ATK-18', name: 'TIPE X JENIA CT-003 5MM*12M', category: 'Alat Tulis (ATK)', price: 6000, cost: 4000, stock: 4, initialStock: 4, minStock: 2, unit: 'pcs', trackStock: true, imageUrl: imgTapeTipex },
      { id: 'prt-1', sku: 'PRT-01', name: 'HVS KOSONG', category: 'Scan / Print / Fotocopy', price: 400, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-2', sku: 'PRT-02', name: 'HITAM PUTIH', category: 'Scan / Print / Fotocopy', price: 500, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-3', sku: 'PRT-03', name: 'SEMI BERWARNA', category: 'Scan / Print / Fotocopy', price: 1000, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-4', sku: 'PRT-04', name: 'BERWARNA TIDAK FULL', category: 'Scan / Print / Fotocopy', price: 1500, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-5', sku: 'PRT-05', name: 'BERWARNA FULL', category: 'Scan / Print / Fotocopy', price: 2000, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, imageUrl: imgPrintSheets },
      { id: 'prt-6', sku: 'PRT-06', name: 'CETAK FOTO', category: 'Scan / Print / Fotocopy', price: 0, cost: 0, stock: 999, minStock: 0, unit: 'lembar', trackStock: false, flexiblePrice: true, imageUrl: imgPhotoBind },
      { id: 'prt-7', sku: 'PRT-07', name: 'JILID', category: 'Scan / Print / Fotocopy', price: 2000, cost: 0, stock: 999, minStock: 0, unit: 'paket', trackStock: false, imageUrl: imgPhotoBind },
    ],
    customers: [],
    sales: [],
    cashflow: [],
    cashDrawers: [],
  };
}

export function createEmptyState(name = 'WARUNG FOSMECH', type: BusinessType = 'retail'): BusinessState {
  return {
    profile: {
      name,
      type,
      address: '',
      phone: '',
      taxRate: 0,
      receiptFooter: `Terima kasih telah berbelanja di ${name}.`,
    },
    products: [],
    customers: [],
    sales: [],
    cashflow: [],
    cashDrawers: [],
  };
}
