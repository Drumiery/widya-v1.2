import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  async createSubscription(tenantId: string, dto: CreateSubscriptionDto) {
    return this.prisma.subscription.create({
      data: {
        tenantId,
        plan: dto.plan,
        status: 'ACTIVE',
        billingCycle: dto.billingCycle || 'MONTHLY',
        price: dto.price,
        startedAt: new Date(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
  }

  async getSubscriptions(tenantId: string) {
    return this.prisma.subscription.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getSubscription(tenantId: string, id: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { id, tenantId },
    });
    if (!subscription) throw new NotFoundException('Subscription tidak ditemukan');
    return subscription;
  }

  async updateSubscription(tenantId: string, id: string, dto: UpdateSubscriptionDto) {
    await this.getSubscription(tenantId, id);
    return this.prisma.subscription.update({
      where: { id },
      data: {
        plan: dto.plan,
        status: dto.status,
        billingCycle: dto.billingCycle,
        price: dto.price,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });
  }

  async cancelSubscription(tenantId: string, id: string) {
    await this.getSubscription(tenantId, id);
    return this.prisma.subscription.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });
  }
}
