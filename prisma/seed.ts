import { PrismaClient, PlanType, TenantStatus, ProductType, StockMovementType, TransactionStatus, TransactionType, PaymentMethod, CashSessionStatus, CustomerTier, DebtStatus, DiscountType, Gender, PrinterType } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ============================================
  // 1. SYSTEM ROLES
  // ============================================
  const systemRoles = [
    { name: 'SUPER_ADMIN', description: 'Super administrator platform', permissions: ['*'], isSystem: true },
    { name: 'OWNER', description: 'Pemilik toko/tenant', permissions: ['*'], isSystem: true },
    { name: 'MANAGER', description: 'Manajer toko', permissions: ['product:read', 'product:create', 'product:update', 'stock:read', 'stock:adjust', 'transaction:read', 'transaction:create', 'customer:read', 'customer:create', 'customer:update', 'report:sales', 'report:stock', 'settings:read', 'settings:update'], isSystem: true },
    { name: 'CASHIER', description: 'Kasir', permissions: ['transaction:create', 'transaction:read', 'customer:read', 'customer:create', 'stock:read'], isSystem: true },
    { name: 'ACCOUNTANT', description: 'Akuntan', permissions: ['transaction:read', 'report:sales', 'report:financial', 'report:tax', 'customer:read', 'customer:debt'], isSystem: true },
    { name: 'VIEWER', description: 'Hanya bisa lihat', permissions: ['product:read', 'stock:read', 'transaction:read', 'customer:read', 'report:sales', 'report:stock'], isSystem: true },
  ];

  for (const role of systemRoles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
  }
  console.log('✅ System roles created');

  // ============================================
  // 2. SUPER ADMIN USER
  // ============================================
  const superAdminEmail = 'superadmin@widya.app';
  const superAdminPassword = await argon2.hash('SuperAdmin123!');

  await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      password: superAdminPassword,
      fullName: 'Super Admin',
      isSuperAdmin: true,
      isActive: true,
    },
  });
  console.log('✅ Super admin created');

  // ============================================
  // 3. DEMO TENANT
  // ============================================
  const demoTenant = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Toko Demo Widya',
      slug: 'demo',
      plan: PlanType.PROFESSIONAL,
      status: TenantStatus.ACTIVE,
    },
  });
  console.log('✅ Demo tenant created');

  // ============================================
  // 4. DEMO OUTLETS
  // ============================================
  const mainOutlet = await prisma.outlet.upsert({
    where: { tenantId_code: { tenantId: demoTenant.id, code: 'MAIN' } },
    update: {},
    create: {
      tenantId: demoTenant.id,
      name: 'Cabang Utama',
      code: 'MAIN',
      address: 'Jl. Merdeka No. 123, Jakarta Pusat',
      phone: '021-1234567',
      email: 'pusat@demo.widya.app',
      isMain: true,
      isActive: true,
    },
  });

  const branchOutlet = await prisma.outlet.upsert({
    where: { tenantId_code: { tenantId: demoTenant.id, code: 'CAB001' } },
    update: {},
    create: {
      tenantId: demoTenant.id,
      name: 'Cabang Sudirman',
      code: 'CAB001',
      address: 'Jl. Sudirman No. 456, Jakarta Selatan',
      phone: '021-7654321',
      email: 'sudirman@demo.widya.app',
      isMain: false,
      isActive: true,
    },
  });
  console.log('✅ Demo outlets created');

  // ============================================
  // 5. OUTLET SETTINGS (Tax on/off per outlet)
  // ============================================
  await prisma.outletSetting.upsert({
    where: { outletId: mainOutlet.id },
    update: {},
    create: {
      outletId: mainOutlet.id,
      taxEnabled: false, // Default OFF untuk toko klontong
      taxRate: 11,
      taxInclusive: false,
      receiptHeader: 'TOKO MAKMUR JAYA',
      receiptFooter: 'Terima kasih telah berbelanja',
      autoPrint: true,
      printerType: 'THERMAL',
      currency: 'IDR',
      decimalPlaces: 0,
      enableCredit: true,
      enableLoyalty: false,
      lowStockAlert: true,
    },
  });

  await prisma.outletSetting.upsert({
    where: { outletId: branchOutlet.id },
    update: {},
    create: {
      outletId: branchOutlet.id,
      taxEnabled: true, // Cabang bisa beda setting
      taxRate: 11,
      taxInclusive: false,
      receiptHeader: 'TOKO MAKMUR JAYA - CABANG SUDIRMAN',
      receiptFooter: 'Terima kasih telah berbelanja',
      autoPrint: true,
      printerType: 'THERMAL',
      currency: 'IDR',
      decimalPlaces: 0,
      enableCredit: true,
      enableLoyalty: true,
      lowStockAlert: true,
    },
  });
  console.log('✅ Outlet settings created');

  // ============================================
  // 6. DEMO USERS
  // ============================================
  const ownerPassword = await argon2.hash('Owner123!');
  const cashierPassword = await argon2.hash('Cashier123!');

  const owner = await prisma.user.upsert({
    where: { email: 'owner@demo.widya.app' },
    update: {},
    create: {
      email: 'owner@demo.widya.app',
      password: ownerPassword,
      fullName: 'Budi Santoso (Owner)',
      phone: '081234567890',
      isActive: true,
    },
  });

  const cashier1 = await prisma.user.upsert({
    where: { email: 'kasir1@demo.widya.app' },
    update: {},
    create: {
      email: 'kasir1@demo.widya.app',
      password: cashierPassword,
      fullName: 'Siti Aminah (Kasir)',
      phone: '081234567891',
      isActive: true,
    },
  });

  const cashier2 = await prisma.user.upsert({
    where: { email: 'kasir2@demo.widya.app' },
    update: {},
    create: {
      email: 'kasir2@demo.widya.app',
      password: cashierPassword,
      fullName: 'Ahmad Fauzi (Kasir)',
      phone: '081234567892',
      isActive: true,
    },
  });
  console.log('✅ Demo users created');

  // ============================================
  // 7. MEMBERSHIPS
  // ============================================
  const ownerRole = await prisma.role.findUnique({ where: { name: 'OWNER' } });
  const cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });
  const managerRole = await prisma.role.findUnique({ where: { name: 'MANAGER' } });

  await prisma.membership.upsert({
    where: { userId_tenantId_outletId: { userId: owner.id, tenantId: demoTenant.id, outletId: mainOutlet.id } },
    update: {},
    create: { userId: owner.id, tenantId: demoTenant.id, roleId: ownerRole.id, outletId: mainOutlet.id, isDefault: true },
  });

  await prisma.membership.upsert({
    where: { userId_tenantId_outletId: { userId: owner.id, tenantId: demoTenant.id, outletId: branchOutlet.id } },
    update: {},
    create: { userId: owner.id, tenantId: demoTenant.id, roleId: ownerRole.id, outletId: branchOutlet.id, isDefault: false },
  });

  await prisma.membership.upsert({
    where: { userId_tenantId_outletId: { userId: cashier1.id, tenantId: demoTenant.id, outletId: mainOutlet.id } },
    update: {},
    create: { userId: cashier1.id, tenantId: demoTenant.id, roleId: cashierRole.id, outletId: mainOutlet.id, isDefault: true },
  });

  await prisma.membership.upsert({
    where: { userId_tenantId_outletId: { userId: cashier2.id, tenantId: demoTenant.id, outletId: branchOutlet.id } },
    update: {},
    create: { userId: cashier2.id, tenantId: demoTenant.id, roleId: cashierRole.id, outletId: branchOutlet.id, isDefault: true },
  });
  console.log('✅ Memberships created');

  // ============================================
  // 8. CATEGORIES
  // ============================================
  const categories = [
    { name: 'Beras & Tepung', code: 'BERAS', sortOrder: 1 },
    { name: 'Minyak & Santan', code: 'MINYAK', sortOrder: 2 },
    { name: 'Telur & Daging', code: 'TELUR', sortOrder: 3 },
    { name: 'Bumbu & Rempah', code: 'BUMBU', sortOrder: 4 },
    { name: 'Mie & Pasta', code: 'MIE', sortOrder: 5 },
    { name: 'Snack & Minuman', code: 'SNACK', sortOrder: 6 },
    { name: 'Sabun & Deterjen', code: 'NON_MAKANAN', sortOrder: 7 },
    { name: 'Lainnya', code: 'LAIN', sortOrder: 8 },
  ];

  const createdCategories = [];
  for (const cat of categories) {
    // Use findFirst + create to avoid unique constraint type issues
    let created = await prisma.category.findFirst({
      where: { tenantId: demoTenant.id, code: cat.code },
    });
    if (!created) {
      created = await prisma.category.create({
        data: { ...cat, tenantId: demoTenant.id },
      });
    }
    createdCategories.push(created);
  }
  console.log('✅ Categories created');

  // ============================================
  // 9. PRODUCTS & VARIANTS (Sembako/klontong)
  // ============================================
  const productsData = [
    {
      name: 'Beras Premium',
      sku: 'BRG-BERAS-PREM',
      baseUnit: 'kg',
      type: ProductType.VARIANT,
      categoryCode: 'BERAS',
      variants: [
        { name: '1kg', sku: 'BRG-BERAS-PREM-1KG', price: 15000, costPrice: 13000 },
        { name: '5kg', sku: 'BRG-BERAS-PREM-5KG', price: 72000, costPrice: 65000 },
        { name: '10kg', sku: 'BRG-BERAS-PREM-10KG', price: 140000, costPrice: 125000 },
        { name: '25kg', sku: 'BRG-BERAS-PREM-25KG', price: 340000, costPrice: 310000 },
      ],
    },
    {
      name: 'Beras Medium',
      sku: 'BRG-BERAS-MED',
      baseUnit: 'kg',
      type: ProductType.VARIANT,
      categoryCode: 'BERAS',
      variants: [
        { name: '5kg', sku: 'BRG-BERAS-MED-5KG', price: 60000, costPrice: 55000 },
        { name: '10kg', sku: 'BRG-BERAS-MED-10KG', price: 115000, costPrice: 105000 },
        { name: '25kg', sku: 'BRG-BERAS-MED-25KG', price: 280000, costPrice: 260000 },
      ],
    },
    {
      name: 'Minyak Goreng',
      sku: 'BRG-MINYAK-GOR',
      baseUnit: 'liter',
      type: ProductType.VARIANT,
      categoryCode: 'MINYAK',
      variants: [
        { name: '200ml', sku: 'BRG-MINYAK-GOR-200ML', price: 4500, costPrice: 3800 },
        { name: '500ml', sku: 'BRG-MINYAK-GOR-500ML', price: 10000, costPrice: 8500 },
        { name: '1L', sku: 'BRG-MINYAK-GOR-1L', price: 18500, costPrice: 16500 },
        { name: '2L', sku: 'BRG-MINYAK-GOR-2L', price: 36000, costPrice: 32000 },
        { name: '5L', sku: 'BRG-MINYAK-GOR-5L', price: 85000, costPrice: 78000 },
      ],
    },
    {
      name: 'Minyak Kelapa',
      sku: 'BRG-MINYAK-KLP',
      baseUnit: 'liter',
      type: ProductType.VARIANT,
      categoryCode: 'MINYAK',
      variants: [
        { name: '500ml', sku: 'BRG-MINYAK-KLP-500ML', price: 15000, costPrice: 13000 },
        { name: '1L', sku: 'BRG-MINYAK-KLP-1L', price: 28000, costPrice: 25000 },
      ],
    },
    {
      name: 'Telur Ayam',
      sku: 'BRG-TELUR-AYM',
      baseUnit: 'kg',
      type: ProductType.VARIANT,
      categoryCode: 'TELUR',
      variants: [
        { name: '1kg', sku: 'BRG-TELUR-AYM-1KG', price: 28000, costPrice: 26000 },
        { name: '1/2kg', sku: 'BRG-TELUR-AYM-HALF', price: 14500, costPrice: 13000 },
        { name: '1/4kg', sku: 'BRG-TELUR-AYM-QUART', price: 7500, costPrice: 6500 },
      ],
    },
    {
      name: 'Gula Pasir',
      sku: 'BRG-GULA-PASIR',
      baseUnit: 'kg',
      type: ProductType.VARIANT,
      categoryCode: 'BERAS',
      variants: [
        { name: '1kg', sku: 'BRG-GULA-PASIR-1KG', price: 14000, costPrice: 12500 },
        { name: '500g', sku: 'BRG-GULA-PASIR-500G', price: 7500, costPrice: 6500 },
      ],
    },
    {
      name: 'Mie Instan',
      sku: 'BRG-MIE-INSTAN',
      baseUnit: 'pcs',
      type: ProductType.VARIANT,
      categoryCode: 'MIE',
      variants: [
        { name: 'Ayam Bawang', sku: 'BRG-MIE-INSTAN-AYAM', price: 3000, costPrice: 2200 },
        { name: 'Soto', sku: 'BRG-MIE-INSTAN-SOTO', price: 3000, costPrice: 2200 },
        { name: 'Goreng', sku: 'BRG-MIE-INSTAN-GORENG', price: 3000, costPrice: 2200 },
      ],
    },
    {
      name: 'Sabun Mandi',
      sku: 'BRG-SABUN-MANDI',
      baseUnit: 'pcs',
      type: ProductType.SIMPLE,
      categoryCode: 'NON_MAKANAN',
      variants: [
        { name: 'Lifebuoy', sku: 'BRG-SABUN-LIFEBUOY', price: 4000, costPrice: 3200 },
        { name: 'Nuvo', sku: 'BRG-SABUN-NUVO', price: 3500, costPrice: 2800 },
      ],
    },
    {
      name: 'Deterjen Bubuk',
      sku: 'BRG-DETERJEN',
      baseUnit: 'kg',
      type: ProductType.VARIANT,
      categoryCode: 'NON_MAKANAN',
      variants: [
        { name: '1kg', sku: 'BRG-DETERJEN-1KG', price: 18000, costPrice: 15000 },
        { name: '500g', sku: 'BRG-DETERJEN-500G', price: 9500, costPrice: 8000 },
      ],
    },
  ];

  for (const p of productsData) {
    const category = createdCategories.find((c) => c.code === p.categoryCode);
    if (!category) continue;

    const product = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: demoTenant.id, sku: p.sku } },
      update: {},
      create: {
        tenantId: demoTenant.id,
        categoryId: category.id,
        name: p.name,
        sku: p.sku,
        baseUnit: p.baseUnit,
        type: p.type,
        hasVariants: p.variants.length > 1,
        isActive: true,
      },
    });

    for (const v of p.variants) {
      await prisma.variant.upsert({
        where: { tenantId_sku: { tenantId: demoTenant.id, sku: v.sku } },
        update: {},
        create: {
          tenantId: demoTenant.id,
          productId: product.id,
          name: v.name,
          sku: v.sku,
          price: v.price,
          costPrice: v.costPrice,
          isActive: true,
        },
      });
    }
  }
  console.log('✅ Products & variants created');

  // ============================================
  // 10. INITIAL STOCK
  // ============================================
  const variants = await prisma.variant.findMany({ where: { tenantId: demoTenant.id } });
  const outlets = await prisma.outlet.findMany({ where: { tenantId: demoTenant.id } });

  for (const outlet of outlets) {
    for (const variant of variants) {
      // Random initial stock
      const initialQty = Math.floor(Math.random() * 50) + 10;
      const minQty = Math.floor(initialQty * 0.2);

      await prisma.stock.upsert({
        where: { tenantId_outletId_variantId: { tenantId: demoTenant.id, outletId: outlet.id, variantId: variant.id } },
        update: {},
        create: {
          tenantId: demoTenant.id,
          outletId: outlet.id,
          variantId: variant.id,
          quantity: initialQty,
          minQuantity: minQty,
          maxQuantity: initialQty * 5,
        },
      });

      // Create opening stock movement
      await prisma.stockMovement.create({
        data: {
          tenantId: demoTenant.id,
          outletId: outlet.id,
          variantId: variant.id,
          type: StockMovementType.OPENING,
          quantity: initialQty,
          previousQty: 0,
          newQty: initialQty,
          reference: 'OPENING',
          notes: 'Saldo awal stok',
          userId: owner.id,
        },
      });
    }
  }
  console.log('✅ Initial stock created');

  // ============================================
  // 11. DEMO CUSTOMERS
  // ============================================
  const customers = [
    { name: 'Ibu Siti', phone: '081234567801', email: 'siti@email.com', address: 'Jl. Mawar No. 1', creditLimit: 500000, tier: CustomerTier.GOLD },
    { name: 'Bapak Budi', phone: '081234567802', email: 'budi@email.com', address: 'Jl. Melati No. 2', creditLimit: 1000000, tier: CustomerTier.SILVER },
    { name: 'Ibu Ani', phone: '081234567803', email: 'ani@email.com', address: 'Jl. Anggrek No. 3', creditLimit: 0, tier: CustomerTier.REGULAR },
    { name: 'Bapak Joko', phone: '081234567804', address: 'Jl. Kenanga No. 4', creditLimit: 2000000, tier: CustomerTier.PLATINUM },
  ];

  let customerCount = 0;
  for (const c of customers) {
    customerCount++;
    const code = `CUST-${String(customerCount).padStart(4, '0')}`;
    await prisma.customer.upsert({
      where: { tenantId_phone: { tenantId: demoTenant.id, phone: c.phone } },
      update: {},
      create: {
        code,
        name: c.name,
        phone: c.phone,
        email: c.email,
        address: c.address,
        creditLimit: c.creditLimit,
        tier: c.tier,
        tenant: { connect: { id: demoTenant.id } },
      },
    });
  }
  console.log('✅ Demo customers created');

  // ============================================
  // 12. COMPLETION
  // ============================================
  console.log('\\n🎉 Database seed completed successfully!');
  console.log('\\n📋 Login credentials:');
  console.log('   Super Admin: superadmin@widya.app / SuperAdmin123!');
  console.log('   Owner: owner@demo.widya.app / Owner123!');
  console.log('   Kasir 1: kasir1@demo.widya.app / Cashier123!');
  console.log('   Kasir 2: kasir2@demo.widya.app / Cashier123!');
  console.log('\\n🏪 Demo tenant: demo.widya.app');
  console.log('   Outlet utama: MAIN (Cabang Utama)');
  console.log('   Outlet cabang: CAB001 (Cabang Sudirman)');
  console.log('\\n⚙️  Tax settings:');
  console.log('   MAIN outlet: taxEnabled = false (klontong)');
  console.log('   CAB001 outlet: taxEnabled = true');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });