import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  // ==================== SUBSCRIPTIONS ====================

  async createSubscription(tenantId: string, plan: string, billingCycle: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new Error('Tenant tidak ditemukan');

    const existing = await this.prisma.subscription.findFirst({
      where: { tenantId, status: 'ACTIVE' },
    });

    if (existing) {
      throw new ConflictException('Tenant sudah memiliki subscription aktif');
    }

    const planPrices = {
      FREE: { monthly: 0, yearly: 0 },
      STARTER: { monthly: 299000, yearly: 2990000 },
      PROFESSIONAL: { monthly: 799000, yearly: 7990000 },
      ENTERPRISE: { monthly: 1999000, yearly: 19990000 },
    };

    const price = planPrices[plan as keyof typeof planPrices]?.[billingCycle as keyof typeof planPrices.FREE] || 0;

    const subscription = await this.prisma.subscription.create({
      data: {
        tenantId,
        plan: plan as any,
        billingCycle: billingCycle as any,
        price,
        status: 'ACTIVE',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + (billingCycle === 'YEARLY' ? 365 : 30) * 24 * 60 * 60 * 1000),
      },
    });

    // Update tenant plan
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { plan: plan as any },
    });

    return subscription;
  }

  async getSubscription(tenantId: string) {
    return this.prisma.subscription.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancelSubscription(tenantId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { tenantId, status: 'ACTIVE' },
    });

    if (!subscription) {
      throw new Error('Tidak ada subscription aktif');
    }

    return this.prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });
  }

  async renewSubscription(tenantId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      throw new Error('Subscription tidak ditemukan');
    }

    const newExpiresAt = new Date(subscription.expiresAt);
    newExpiresAt.setDate(newExpiresAt.getDate() + (subscription.billingCycle === 'YEARLY' ? 365 : 30));

    return this.prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'ACTIVE',
        expiresAt: newExpiresAt,
        cancelledAt: null,
      },
    });
  }

  // ==================== INVOICES ====================

  async generateInvoice(tenantId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { tenantId, status: 'ACTIVE' },
    });

    if (!subscription) {
      throw new Error('Tidak ada subscription aktif');
    }

    // Create invoice record (simplified)
    return {
      id: `INV-${Date.now()}`,
      tenantId,
      subscriptionId: subscription.id,
      amount: subscription.price,
      status: 'PENDING',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    };
  }

  // ==================== USAGE & LIMITS ====================

  async checkLimits(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: { outlets: true, users: true, products: true },
        },
        subscription: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!tenant) throw new Error('Tenant tidak ditemukan');

    const limits = this.getPlanLimits(tenant.plan);

    return {
      plan: tenant.plan,
      outlets: {
        used: tenant._count.outlets,
        limit: limits.outlets,
        percentage: (tenant._count.outlets / limits.outlets) * 100,
      },
      users: {
        used: tenant._count.users,
        limit: limits.users,
        percentage: (tenant._count.users / limits.users) * 100,
      },
      products: {
        used: tenant._count.products,
        limit: limits.products,
        percentage: (tenant._count.products / limits.products) * 100,
      },
      subscription: tenant.subscription[0],
    };
  }

  private getPlanLimits(plan: string) {
    const limits = {
      FREE: { outlets: 1, users: 2, products: 50 },
      STARTER: { outlets: 3, users: 5, products: 500 },
      PROFESSIONAL: { outlets: 10, users: 20, products: 5000 },
      ENTERPRISE: { outlets: 999, users: 999, products: 99999 },
    };

    return limits[plan as keyof typeof limits] || limits.FREE;
  }

  async canCreateOutlet(tenantId: string): Promise<boolean> {
    const limits = await this.checkLimits(tenantId);
    return limits.outlets.used < limits.outlets.limit;
  }

  async canCreateUser(tenantId: string): Promise<boolean> {
    const limits = await this.checkLimits(tenantId);
    return limits.users.used < limits.users.limit;
  }

  async canCreateProduct(tenantId: string): Promise<boolean> {
    const limits = await this.checkLimits(tenantId);
    return limits.products.used < limits.products.limit;
  }
}