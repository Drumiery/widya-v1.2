import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateProductDto,
  UpdateProductDto,
  CreateCategoryDto,
  UpdateCategoryDto,
  CreateVariantDto,
  UpdateVariantDto,
} from './dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  // Category methods
  async createCategory(tenantId: string, dto: CreateCategoryDto) {
    if (dto.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: dto.parentId, tenantId },
      });
      if (!parent) throw new NotFoundException('Parent category not found');
    }

    return this.prisma.category.create({
      data: { ...dto, tenantId },
    });
  }

  async getCategories(tenantId: string, search?: string) {
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.category.findMany({
      where,
      orderBy: { name: 'asc' },
      include: { children: true, _count: { select: { products: true } } },
    });
  }

  async updateCategory(tenantId: string, id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.findFirst({ where: { id, tenantId } });
    if (!category) throw new NotFoundException('Category not found');

    if (dto.parentId) {
      const parent = await this.prisma.category.findFirst({
        where: { id: dto.parentId, tenantId },
      });
      if (!parent) throw new NotFoundException('Parent category not found');
      if (parent.id === id) throw new BadRequestException('Cannot set self as parent');
    }

    return this.prisma.category.update({
      where: { id, tenantId },
      data: dto,
    });
  }

  async deleteCategory(tenantId: string, id: string) {
    const category = await this.prisma.category.findFirst({ where: { id, tenantId } });
    if (!category) throw new NotFoundException('Category not found');

    const hasChildren = await this.prisma.category.count({ where: { parentId: id, tenantId } });
    const hasProducts = await this.prisma.product.count({ where: { categoryId: id, tenantId } });

    if (hasChildren > 0 || hasProducts > 0) {
      throw new BadRequestException('Cannot delete category with children or products');
    }

    return this.prisma.category.delete({ where: { id, tenantId } });
  }

  // Product methods
  async createProduct(tenantId: string, outletId: string, dto: CreateProductDto) {
    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, tenantId },
      });
      if (!category) throw new NotFoundException('Category not found');
    }

    const product = await this.prisma.product.create({
      data: {
        ...dto,
        tenantId,
        outletId,
        variants: dto.variants ? { create: dto.variants } : undefined,
      },
      include: { category: true, variants: true },
    });

    // Create initial stock records for each variant
    if (product.variants && product.variants.length > 0) {
      await Promise.all(
        product.variants.map((variant) =>
          this.prisma.stock.create({
            data: {
              tenantId,
              outletId,
              productId: product.id,
              variantId: variant.id,
              quantity: 0,
              minStock: variant.minStock || 10,
              maxStock: variant.maxStock || 1000,
            },
          })
        )
      );
    }

    return product;
  }

  async findProducts(tenantId: string, params: any, outletId?: string) {
    const page = parseInt(params.page) || 1;
    const limit = parseInt(params.limit) || 20;
    const skip = (page - 1) * limit;
    const { sort, order, search } = params;

    const where: any = {
      tenantId,
      ...(outletId && { outletId }),
      ...this.buildPrismaWhere(search, ['name', 'sku', 'barcode', 'description']),
    };

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: this.buildPrismaOrderBy({ sort, order }),
        include: {
          category: true,
          variants: true,
          stocks: outletId ? { where: { outletId } } : true,
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    // Add stock info for each product
    const productsWithStock = await Promise.all(
      products.map(async (product) => {
        const stock = outletId
          ? product.stocks[0]
          : await this.prisma.stock.findMany({
              where: { variantId: { in: product.variants.map((v) => v.id) } },
              include: { outlet: true },
            });

        return { ...product, stock };
      })
    );

    return this.paginate(productsWithStock, total, { page, limit, sort: params.sort, order: params.order });
  }

  async findProductById(tenantId: string, id: string, outletId?: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: {
        category: true,
        variants: { include: { stocks: outletId ? { where: { outletId } } : true } },
        stocks: outletId ? { where: { outletId } } : true,
      },
    });

    if (!product) throw new NotFoundException('Produk tidak ditemukan');

    return product;
  }

  async updateProduct(tenantId: string, id: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new NotFoundException('Produk tidak ditemukan');

    if (dto.sku && dto.sku !== product.sku) {
      const existing = await this.prisma.product.findFirst({
        where: { tenantId, sku: dto.sku, NOT: { id } },
      });
      if (existing) throw new ConflictException('SKU sudah digunakan');
    }

    if (dto.barcode && dto.barcode !== product.barcode) {
      const existing = await this.prisma.product.findFirst({
        where: { tenantId, barcode: dto.barcode, NOT: { id } },
      });
      if (existing) throw new ConflictException('Barcode sudah digunakan');
    }

    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, tenantId },
      });
      if (!category) throw new NotFoundException('Kategori tidak ditemukan');
    }

    return this.prisma.product.update({
      where: { id, tenantId },
      data: dto,
      include: { category: true, variants: true },
    });
  }

  async deleteProduct(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new NotFoundException('Produk tidak ditemukan');

    // Check if product has transactions
    const hasTransactions = await this.prisma.transactionItem.count({
      where: { productId: id, tenantId: tenantId },
    });

    if (hasTransactions > 0) {
      // Soft delete - mark inactive
      return this.prisma.product.update({
        where: { id, tenantId },
        data: { isActive: false },
      });
    }

    await this.prisma.product.delete({ where: { id, tenantId } });
    return { success: true };
  }

  // Variant methods
  async getVariants(productId: string, tenantId: string) {
    return this.prisma.variant.findMany({
      where: { productId, tenantId },
      include: { stocks: true },
    });
  }

  async createVariant(tenantId: string, productId: string, dto: CreateVariantDto) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, tenantId } });
    if (!product) throw new NotFoundException('Product not found');

    if (dto.sku) {
      const existing = await this.prisma.variant.findFirst({
        where: { tenantId, sku: dto.sku, NOT: { productId } },
      });
      if (existing) throw new ConflictException('SKU already exists');
    }

    const variant = await this.prisma.variant.create({
      data: { ...dto, productId, tenantId },
    });

    // Create stock record for the new variant
    await this.prisma.stock.create({
      data: {
        tenantId,
        outletId: product.outletId,
        productId,
        variantId: variant.id,
        quantity: 0,
        minStock: dto.minStock || 10,
        maxStock: dto.maxStock || 1000,
      },
    });

    return variant;
  }

  async updateVariant(tenantId: string, variantId: string, dto: UpdateVariantDto) {
    const variant = await this.prisma.variant.findFirst({ where: { id: variantId, tenantId } });
    if (!variant) throw new NotFoundException('Variant not found');

    if (dto.sku && dto.sku !== variant.sku) {
      const existing = await this.prisma.variant.findFirst({
        where: { tenantId, sku: dto.sku, NOT: { id: variantId } },
      });
      if (existing) throw new ConflictException('SKU already exists');
    }

    return this.prisma.variant.update({
      where: { id: variantId, tenantId },
      data: dto,
    });
  }

  async deleteVariant(tenantId: string, variantId: string) {
    const variant = await this.prisma.variant.findFirst({ where: { id: variantId, tenantId } });
    if (!variant) throw new NotFoundException('Variant not found');

    await this.prisma.variant.delete({ where: { id: variantId, tenantId } });
    return { success: true };
  }

  // Import/Export
  async importProducts(tenantId: string, outletId: string, products: any[]) {
    const results = [];
    for (const product of products) {
      try {
        const created = await this.createProduct(tenantId, outletId, product);
        results.push({ success: true, product: created });
      } catch (error) {
        results.push({ success: false, product, error: error.message });
      }
    }
    return results;
  }

  async exportProducts(tenantId: string) {
    return this.prisma.product.findMany({
      where: { tenantId },
      include: { category: true, variants: { include: { stocks: true } } },
    });
  }

  // Outlet statistics
  async getOutletStats(tenantId: string) {
    const outlets = await this.prisma.outlet.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, code: true },
    });

    const stats = await Promise.all(
      outlets.map(async (outlet) => {
        const productCount = await this.prisma.product.count({
          where: { tenantId, outletId: outlet.id, isActive: true },
        });
        const variantCount = await this.prisma.variant.count({
          where: { tenantId, product: { outletId: outlet.id }, isActive: true },
        });
        const lowStockCount = await this.prisma.stock.count({
          where: { tenantId, outletId: outlet.id, quantity: { lte: 10 } },
        });

        return { outlet, productCount, variantCount, lowStockCount };
      })
    );

    return stats;
  }

  // Helper methods
  private buildPrismaWhere(search?: string, fields: string[] = []) {
    if (!search) return {};
    return {
      OR: fields.map((field) => ({
        [field]: { contains: search, mode: 'insensitive' as const },
      })),
    };
  }

  private buildPrismaOrderBy(params: { sort?: string; order?: string }) {
    const { sort = 'createdAt', order = 'desc' } = params;
    return { [sort]: order };
  }

  private paginate(data: any[], total: number, params: { page: number; limit: number; sort?: string; order?: string }) {
    return {
      data,
      meta: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(total / params.limit),
        sort: params.sort,
        order: params.order,
      },
    };
  }
}
