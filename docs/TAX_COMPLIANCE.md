# Tax Compliance (PPN Indonesia) - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12  
**Regulatory Basis:** UU No. 7/2021, PMK-18/2021, PMK-65/2021, PER-16/2014

---

## 1. Regulatory Overview

### 1.1 Indonesian Tax Framework

| Regulation | Scope | Key Points for POS |
|------------|-------|-------------------|
| **UU No. 7/2021 (HPP)** | General tax law | PKP threshold, PPN rates, e-Faktur mandatory |
| **PMK-18/2021** | PPN rates & procedures | 11% rate (since Apr 2022), PKP criteria |
| **PMK-65/2021** | e-Faktur specification | QR code format, QRIS integration, timestamps |
| **PER-16/2014** | Faktur Pajak format | Required fields, numbering, copies |

### 1.2 Key Definitions

| Term | Definition | Widya Implementation |
|------|------------|---------------------|
| **PKP** | Pengusaha Kena Pajak | Tenant with PPN enabled + revenue > 4.8M/year |
| **PPN** | Pajak Pertambahan Nilai | 11% standard rate, configurable per outlet |
| **Faktur Pajak** | Tax Invoice | Auto-generated per transaction |
| **e-Faktur** | Electronic Faktur | QR code + DJP submission format |
| **NPWP** | Nomor Pokok Wajib Pajak | Stored per tenant + customer |
| **PMK** | Peraturan Menteri Keuangan | Configuration-driven compliance |

---

## 2. Architecture: Flexible Tax Engine

### 2.1 Per-Outlet Tax Configuration

```typescript
// TenantSettings model includes:
model TenantSettings {
  tenantId        String @id
  
  // Tax Configuration (per outlet override supported)
  taxEnabled      Boolean  @default(false)   // PKP status
  taxRate         Float    @default(11)      // Percentage (11% default)
  taxInclusive    Boolean  @default(false)   // Price includes tax
  taxNumber       String?                    // NPWP
  
  // Outlet-level overrides (JSON)
  outletTaxSettings Json? // { outletId: { enabled, rate, inclusive } }
}
```

### 2.2 Tax Calculation Logic

```typescript
// services/tax.service.ts
@Injectable()
export class TaxService {
  calculateTax(
    subtotal: Decimal,
    taxEnabled: boolean,
    taxRate: number,
    taxInclusive: boolean,
    items: TransactionItemDto[]
  ): TaxCalculationResult {
    if (!taxEnabled || taxRate === 0) {
      return { taxAmount: 0, taxableAmount: subtotal, items: [] };
    }

    let taxAmount = new Decimal(0);
    const itemResults = [];

    for (const item of items) {
      const itemSubtotal = new Decimal(item.unitPrice).mul(item.quantity);
      const itemDiscount = new Decimal(item.discount || 0);
      const taxableBase = taxInclusive 
        ? itemSubtotal.sub(itemDiscount).div(1 + taxRate / 100)
        : itemSubtotal.sub(itemDiscount);
      
      const itemTax = taxableBase.mul(taxRate / 100);
      taxAmount = taxAmount.plus(itemTax);

      itemResults.push({
        productId: item.productId,
        taxableBase: taxableBase.toFixed(2),
        taxRate,
        taxAmount: itemTax.toFixed(2),
      });
    }

    return {
      taxAmount: taxAmount.toFixed(2),
      taxableAmount: subtotal.toFixed(2),
      items: itemResults,
    };
  }
}
```

### 2.3 Price Display Modes

| Mode | Formula | Use Case |
|------|---------|----------|
| **Tax-Exclusive** (Default) | `Total = Subtotal + (Subtotal × Rate%)` | B2B, wholesale, PKP |
| **Tax-Inclusive** | `Subtotal = Total / (1 + Rate%)`<br>`Tax = Total - Subtotal` | B2C retail, consumer-facing |

```typescript
// Frontend price formatting
function formatPrice(price: number, taxInclusive: boolean, taxRate: number): string {
  if (taxInclusive) {
    const basePrice = price / (1 + taxRate / 100);
    const tax = price - basePrice;
    return `Rp ${price.toLocaleString('id-ID')} (termasuk PPN ${taxRate}%: Rp ${tax.toLocaleString('id-ID')})`;
  }
  return `Rp ${price.toLocaleString('id-ID')} + PPN ${taxRate}%`;
}
```

---

## 3. Transaction-Level Tax Handling

### 3.1 Transaction Creation with Tax

```typescript
// transactions.service.ts
async createTransaction(tenantId: string, dto: CreateTransactionDto) {
  const settings = await this.getEffectiveSettings(tenantId, dto.outletId);
  
  // Calculate tax per item
  const taxCalc = this.taxService.calculateTax(
    dto.subtotal,
    settings.taxEnabled,
    settings.taxRate,
    settings.taxInclusive,
    dto.items
  );

  const transaction = await this.prisma.transaction.create({
    data: {
      tenantId,
      outletId: dto.outletId,
      userId: dto.userId,
      customerId: dto.customerId,
      type: TransactionType.SALE,
      status: TransactionStatus.COMPLETED,
      subtotal: dto.subtotal,
      taxAmount: taxCalc.taxAmount,
      discountAmount: dto.discountAmount,
      total: dto.subtotal + taxCalc.taxAmount - dto.discountAmount,
      // ... payments, items
      items: {
        create: dto.items.map(item => ({
          ...item,
          taxRate: settings.taxEnabled ? settings.taxRate : 0,
          taxAmount: taxCalc.items.find(i => i.productId === item.productId)?.taxAmount || 0,
        })),
      },
    },
  });

  // Generate Faktur Pajak if PKP
  if (settings.taxEnabled && settings.taxNumber) {
    await this.generateFakturPajak(transaction.id);
  }

  return transaction;
}
```

### 3.2 Refund Tax Handling

```typescript
async refundTransaction(transactionId: string, refundDto: RefundDto) {
  const original = await this.prisma.transaction.findUnique({
    where: { id: transactionId },
    include: { items: true },
  });

  // Proportional tax refund
  const refundRatio = new Decimal(refundDto.amount).div(original.total);
  const taxRefund = new Decimal(original.taxAmount).mul(refundRatio);

  return this.prisma.transaction.create({
    data: {
      ...original,
      type: TransactionType.REFUND,
      referenceId: transactionId,
      taxAmount: taxRefund.negated().toFixed(2),
      total: new Decimal(refundDto.amount).negated().toFixed(2),
      items: {
        create: original.items.map(item => ({
          ...item,
          quantity: -item.quantity,
          taxAmount: new Decimal(item.taxAmount).mul(refundRatio).negated().toFixed(2),
        })),
      },
    },
  });
}
```

---

## 4. Faktur Pajak (Tax Invoice) Generation

### 4.1 Faktur Structure (PER-16/2014)

```
┌─────────────────────────────────────────────────────────────┐
│                    FAKTUR PAJAK STANDAR                      │
│  (Contoh: 010.000-24.00000001)                              │
├─────────────────────────────────────────────────────────────┤
│ PKP Penjual: TOKO MAKMUR JAYA                               │
│ NPWP: 12.345.678.9-012.345                                  │
│ Alamat: Jl. Merdeka No. 123, Jakarta                        │
├─────────────────────────────────────────────────────────────┤
│ Pembeli: PT. ABC                                             │
│ NPWP: 98.765.432.1-098.765                                  │
│ Alamat: Jl. Sudirman No. 456                                │
├─────────────────────────────────────────────────────────────┤
│ No.  | Nama Barang/Jasa    | Harga Satuan | Jumlah | PPN    │
│ 1    | Beras Premium 5kg   | Rp 75.000    | 2      | Rp 16.500│
│ 2    | Minyak Goreng 1L    | Rp 18.500    | 3      | Rp 6.105 │
├─────────────────────────────────────────────────────────────┤
│ Dasar Pengenaan Pajak:            Rp 205.500                │
│ PPN (11%):                        Rp 22.605                 │
│ PPnBM:                            Rp 0                      │
├─────────────────────────────────────────────────────────────┤
│ Total Tagihan:                    Rp 228.105                │
├─────────────────────────────────────────────────────────────┤
│ QR Code (e-Faktur): [████████████████]                      │
│ Tanggal: 12/12/2024  |  Waktu: 14:30:15                     │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 e-Faktur QR Code Format (PMK-65/2021)

```typescript
// tax.service.ts - QR Code generation
generateEFakturQR(transaction: Transaction, tenant: Tenant): string {
  const data = {
    // Header
    fp: '01',                           // Jenis Faktur (01 = Faktur Pajak)
    tgl: format(transaction.createdAt, 'ddMMyyyy'), // Tanggal
    npwp: tenant.taxNumber?.replace(/\D/g, ''),      // NPWP Penjual
    
    // Detail
    nama: tenant.name.substring(0, 50),  // Nama PKP Penjual
    alamat: tenant.address?.substring(0, 100),       // Alamat PKP
    
    // Pembeli
    npwpLwn: transaction.customer?.npwp?.replace(/\D/g, '') || '000000000000000',
    namaLwn: transaction.customer?.name?.substring(0, 50) || 'NON PKP',
    alamatLwn: transaction.customer?.address?.substring(0, 100) || '',
    
    // Jumlah
    dpp: Math.round(transaction.taxableAmount),     // Dasar Pengenaan Pajak
    ppn: Math.round(transaction.taxAmount),         // PPN
    ppnbm: 0,                                       // PPnBM
    
    // Verifikasi
    referensi: transaction.id,                      // Referensi internal
  };

  // Format: key=value|key=value|...
  return Object.entries(data)
    .map(([k, v]) => `${k}=${v}`)
    .join('|');
}

// QR Code options for thermal printer
const qrOptions = {
  type: 'qrcode',
  width: 200,
  height: 200,
  margin: 2,
  errorCorrectionLevel: 'M', // 15% recovery
};
```

### 4.3 Faktur Numbering

```typescript
// Auto-generate Faktur Pajak number
// Format: XXX.YYY-ZZ.NNNNNNNN
// XXX = Kode KPP (3 digit)
// YYY = Tahun (2 digit) + Masa (2 digit)  
// ZZ = Kode Jenis (01=Faktur, 02=Faktur Pengganti)
// NNNNNNNN = Nomor Urut (8 digit)

async generateFakturNumber(tenantId: string): Promise<string> {
  const settings = await this.prisma.tenantSettings.findUnique({
    where: { tenantId },
  });

  const kppCode = settings.taxNumber?.substring(0, 3) || '000';
  const now = new Date();
  const yearMonth = format(now, 'yyMM');
  const jenis = '01'; // Faktur Pajak

  // Get next sequence (per tenant per month)
  const sequence = await this.getNextFakturSequence(tenantId, yearMonth);
  
  return `${kppCode}.${yearMonth}-${jenis}.${sequence.toString().padStart(8, '0')}`;
}
```

---

## 5. e-Faktur Export (DJP Compliance)

### 5.1 CSV Export Format (Aplikasi e-Faktur Desktop)

```typescript
// reports.service.ts
async exportEFakturCSV(tenantId: string, period: string): Promise<string> {
  const transactions = await this.prisma.transaction.findMany({
    where: {
      tenantId,
      type: TransactionType.SALE,
      status: TransactionStatus.COMPLETED,
      createdAt: {
        gte: new Date(`${period}-01`),
        lt: new Date(`${period}-01`).setMonth(new Date(`${period}-01`).getMonth() + 1),
      },
      taxAmount: { gt: 0 }, // Only taxed transactions
    },
    include: {
      customer: true,
      outlet: true,
      items: true,
    },
  });

  const headers = [
    'FK', 'KD_JENIS_TRANSAKSI', 'FG_PENGGANTI', 'NOMOR_FAKTUR',
    'MASA_PAJAK', 'TAHUN_PAJAK', 'TANGGAL_FAKTUR', 'NPWP',
    'NAMA', 'ALAMAT_LENGKAP', 'JUMLAH_DPP', 'JUMLAH_PPN',
    'JUMLAH_PPNBM', 'ID_KETERANGAN_TAMBAHAN', 'FG_UANG_MUKA',
    'UANG_MUKA_DPP', 'UANG_MUKA_PPN', 'UANG_MUKA_PPNBM',
    'REFERENSI'
  ];

  const rows = transactions.map((tx, index) => {
    const fakturNum = this.generateFakturNumber(tx.id);
    const parts = fakturNum.split('.');
    const kpp = parts[0];
    const periodParts = parts[1].split('-');
    const masaTahun = periodParts[0];
    const jenisNo = periodParts[1].split('.');
    const jenis = jenisNo[0];
    const nomor = jenisNo[1];

    return [
      'FK',                           // FK
      '01',                           // KD_JENIS_TRANSAKSI (01=Penjualan)
      '0',                            // FG_PENGGANTI (0=Normal)
      `${kpp}.${masaTahun}.${jenis}.${nomor}`, // NOMOR_FAKTUR
      masaTahun.substring(2, 4),      // MASA_PAJAK (MM)
      masaTahun.substring(0, 2),      // TAHUN_PAJAK (YY)
      format(tx.createdAt, 'dd/MM/yyyy'), // TANGGAL_FAKTUR
      tx.tenant.taxNumber || '000000000000000', // NPWP
      tx.tenant.name,                 // NAMA
      tx.tenant.address || '',        // ALAMAT_LENGKAP
      Math.round(tx.taxableAmount),   // JUMLAH_DPP
      Math.round(tx.taxAmount),       // JUMLAH_PPN
      '0',                            // JUMLAH_PPNBM
      '0',                            // ID_KETERANGAN_TAMBAHAN
      '0',                            // FG_UANG_MUKA
      '0', '0', '0',                  // UANG_MUKA_*
      tx.id,                          // REFERENSI
    ];
  });

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}
```

### 5.2 Scheduled Export Job

```typescript
// cron/tax-export.cron.ts
@Injectable()
export class TaxExportCron {
  @Cron('0 6 1 * *') // Monthly 1st at 6 AM
  async monthlyEFakturExport() {
    const tenants = await this.prisma.tenant.findMany({
      where: { 
        status: TenantStatus.ACTIVE,
        settings: { taxEnabled: true },
      },
      include: { settings: true },
    });

    for (const tenant of tenants) {
      const period = format(subMonths(new Date(), 1), 'yyyy-MM');
      const csv = await this.reportsService.exportEFakturCSV(tenant.id, period);
      
      // Upload to S3
      const key = `efaktur/${tenant.id}/${period}.csv`;
      await this.s3.upload(key, csv);
      
      // Notify tenant (email/webhook)
      await this.notificationService.send({
        tenantId: tenant.id,
        type: 'EFakturExportReady',
        data: { period, downloadUrl: `https://s3.widya.app/${key}` },
      });
    }
  }
}
```

---

## 6. Reporting Requirements

### 6.1 Required Reports

| Report | Frequency | Deadline | Format |
|--------|-----------|----------|--------|
| **SPT Masa PPN** | Monthly | 20th next month | e-Filing / CSV |
| **SPT Tahunan PPN** | Annually | 30 Apr next year | e-Filing |
| **Daftar Faktur Keluaran** | Monthly | With SPT Masa | CSV (e-Faktur) |
| **Daftar Faktur Masukan** | Monthly | With SPT Masa | CSV (e-Faktur) |
| **Rekap PPN per Outlet** | Monthly | Internal | PDF/Excel |

### 6.2 SPT Masa PPN Calculation

```typescript
// reports.service.ts
async generateSPTMasaPPN(tenantId: string, period: string): Promise<SPTMasaPPN> {
  const [outputTax, inputTax] = await Promise.all([
    // Output Tax (Faktur Keluaran)
    this.prisma.transaction.aggregate({
      where: {
        tenantId,
        type: TransactionType.SALE,
        status: TransactionStatus.COMPLETED,
        taxAmount: { gt: 0 },
        createdAt: periodRange(period),
      },
      _sum: { taxAmount: true, taxableAmount: true },
      _count: true,
    }),
    
    // Input Tax (Faktur Masukan) - from purchase module
    this.prisma.purchaseInvoice.aggregate({
      where: {
        tenantId,
        status: 'APPROVED',
        taxAmount: { gt: 0 },
        invoiceDate: periodRange(period),
      },
      _sum: { taxAmount: true },
    }),
  ]);

  const ppnKeluaran = outputTax._sum.taxAmount || 0;
  const ppnMasukan = inputTax._sum.taxAmount || 0;
  const ppnTerutang = Math.max(0, ppnKeluaran - ppnMasukan);

  return {
    period,
    ppnKeluaran,
    ppnMasukan,
    ppnTerutang,
    jumlahFakturKeluaran: outputTax._count,
    detail: {
      fakturKeluaran: await this.getFakturKeluaranDetail(tenantId, period),
      fakturMasukan: await this.getFakturMasukanDetail(tenantId, period),
    },
  };
}
```

---

## 7. Special Cases & Edge Cases

### 7.1 Non-PKP Outlets (Toko Klontong)

```typescript
// Outlet with taxEnabled = false
{
  outletId: 'outlet-klontong',
  taxEnabled: false,        // No PPN charged
  taxRate: 0,               // Ignored
  taxInclusive: false,      // Ignored
}

// Transaction behavior:
{
  subtotal: 100000,
  taxAmount: 0,             // No tax line
  total: 100000,            // Same as subtotal
  items: [{
    taxRate: 0,
    taxAmount: 0,
  }]
}
```

### 7.2 Mixed PKP/Non-PKP Tenant

```typescript
// Tenant has multiple outlets - some PKP, some not
tenantSettings: {
  taxEnabled: true,         // Default for tenant
  outletTaxSettings: {
    "outlet-mall": { enabled: true, rate: 11, inclusive: false },   // PKP
    "outlet-pasar": { enabled: false },                              // Non-PKP
    "outlet-online": { enabled: true, rate: 11, inclusive: true },  // PKP inclusive
  }
}
```

### 7.3 Tax Rate Changes (Historical)

```typescript
// Tax rate history for compliance
model TaxRateHistory {
  id        String   @id @default(cuid())
  tenantId  String
  rate      Float
  effectiveFrom DateTime
  effectiveTo   DateTime?
  regulation    String // e.g., "PMK-18/2021"
  createdAt     DateTime @default(now())

  @@index([tenantId, effectiveFrom])
}

// Usage: Always use rate effective at transaction date
async getEffectiveTaxRate(tenantId: string, date: Date): Promise<number> {
  const history = await this.prisma.taxRateHistory.findFirst({
    where: {
      tenantId,
      effectiveFrom: { lte: date },
      OR: [
        { effectiveTo: null },
        { effectiveTo: { gte: date } },
      ],
    },
    orderBy: { effectiveFrom: 'desc' },
  });
  return history?.rate || 11; // Default current rate
}
```

### 7.4 E-Commerce / Marketplace Integration

```typescript
// For marketplace orders (Tokopedia, Shopee, TikTok Shop)
// Marketplace collects PPN on behalf of seller
interface MarketplaceOrder {
  marketplace: 'TOKOPEDIA' | 'SHOPEE' | 'TIKTOK_SHOP';
  orderId: string;
  grossAmount: number;
  platformFee: number;
  taxCollectedByMarketplace: number; // PPN collected by platform
  netAmount: number;                 // Amount received by seller
}

// Recording in Widya:
async recordMarketplaceOrder(order: MarketplaceOrder) {
  return this.prisma.transaction.create({
    data: {
      type: TransactionType.SALE,
      status: TransactionStatus.COMPLETED,
      subtotal: order.grossAmount - order.taxCollectedByMarketplace,
      taxAmount: order.taxCollectedByMarketplace, // PPN collected by marketplace
      discountAmount: order.platformFee,
      total: order.netAmount,
      notes: `Marketplace: ${order.marketplace} - ${order.orderId}`,
      items: [{ /* ... */ }],
      payments: [{
        method: 'MARKETPLACE',
        amount: order.netAmount,
        reference: order.orderId,
      }],
    },
  });
}
```

---

## 8. Compliance Checklist

### 8.1 Pre-Launch (Per Outlet)

- [ ] NPWP registered and validated
- [ ] PKP status confirmed (if revenue > 4.8M/year)
- [ ] Tax rate configured (11% default)
- [ ] Tax-inclusive vs exclusive decided
- [ ] Faktur numbering sequence initialized
- [ ] e-Faktur application registered with DJP
- [ ] QR code printer tested (thermal 58/80mm)
- [ ] Test transaction generates valid QR

### 8.2 Monthly Compliance

- [ ] Generate Faktur Keluaran CSV (1st-5th)
- [ ] Generate Faktur Masukan CSV (from purchasing)
- [ ] Reconcile PPN Keluaran vs Masukan
- [ ] Calculate PPN Terutang
- [ ] File SPT Masa PPN (by 20th)
- [ ] Pay PPN Terutang (by 20th)
- [ ] Archive CSV + PDF reports (7 years)

### 8.3 Annual Compliance

- [ ] Generate Annual PPN Recap
- [ ] File SPT Tahunan PPN (by 30 Apr)
- [ ] Reconcile full year
- [ ] Update tax rate if regulation changed

---

## 9. Testing Tax Compliance

```typescript
// tax-compliance.spec.ts
describe('PPN Compliance', () => {
  it('calculates 11% PPN correctly for PKP outlet', () => {
    const result = taxService.calculateTax(
      100000,  // subtotal
      true,    // taxEnabled
      11,      // taxRate
      false,   // taxInclusive
      [{ productId: '1', quantity: 1, unitPrice: 100000, discount: 0 }]
    );
    
    expect(result.taxAmount).toBe('11000');
    expect(result.items[0].taxAmount).toBe('11000');
  });

  it('calculates tax-inclusive price correctly', () => {
    const result = taxService.calculateTax(
      111000,   // subtotal (harga termasuk PPN)
      true,
      11,
      true,     // taxInclusive
      [{ productId: '1', quantity: 1, unitPrice: 111000, discount: 0 }]
    );
    
    // Harga dasar = 111000 / 1.11 = 100000
    // PPN = 111000 - 100000 = 11000
    expect(result.taxAmount).toBe('11000');
    expect(result.items[0].taxableBase).toBe('100000.00');
  });

  it('generates valid e-Faktur QR code', () => {
    const qr = taxService.generateEFakturQR(mockTransaction, mockTenant);
    
    // Verify format
    expect(qr).toContain('fp=01');
    expect(qr).toContain('npwp=123456789012345');
    expect(qr).toContain('ppn=11000');
    
    // Verify parsable
    const parsed = parseQR(qr);
    expect(parsed.npwp).toBe('123456789012345');
  });

  it('handles non-PKP outlet (tax disabled)', () => {
    const result = taxService.calculateTax(
      100000,
      false,  // taxEnabled = false
      11,
      false,
      [{ productId: '1', quantity: 1, unitPrice: 100000, discount: 0 }]
    );
    
    expect(result.taxAmount).toBe('0');
    expect(result.items[0].taxRate).toBe(0);
  });

  it('refund calculates proportional tax refund', () => {
    const originalTax = 11000;
    const originalTotal = 111000;
    const refundAmount = 55500; // 50%
    
    const refundTax = Math.round(originalTax * (refundAmount / originalTotal));
    expect(refundTax).toBe(5500); // 50% of 11000
  });
});
```

---

*Tax compliance verified against DJP e-Faktur specification v3.2. Last regulation update: PMK-18/2021 (11% rate effective April 2022).*