import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as argon2 from 'argon2';

import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Injectable()
export class TenantService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateTenantDto, ownerId: string) {
    // Check if slug exists
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });

    if (existing) {
      throw new ConflictException('Slug tenant sudah digunakan');
    }

    // Check if domain exists
    if (dto.domain) {
      const existingDomain = await this.prisma.tenant.findUnique({
        where: { domain: dto.domain },
      });

      if (existingDomain) {
        throw new ConflictException('Domain sudah digunakan');
      }
    }

    // Hash owner password
    const hashedPassword = await argon2.hash(dto.ownerPassword);

    // Create tenant with owner in transaction
    const tenant = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          domain: dto.domain,
          plan: dto.plan || 'STARTER',
          status: 'ACTIVE',
        },
      });

      // Create owner user
      const owner = await tx.user.create({
        data: {
          email: dto.ownerEmail,
          password: await argon2.hash(dto.ownerPassword),
          fullName: dto.ownerName,
          phone: dto.ownerPhone,
        },
      });

      // Get OWNER role
      const ownerRole = await tx.role.findFirst({
        where: { name: 'OWNER' },
      });

      // Create main outlet
      const outlet = await tx.outlet.create({
        data: {
          tenantId: tenant.id,
          name: dto.outletName || 'Cabang Utama',
          code: 'MAIN',
          isMain: true,
        },
      });

      // Create membership
      await tx.membership.create({
        data: {
          userId: owner.id,
          tenantId: tenant.id,
          roleId: (await tx.role.findFirst({ where: { name: 'OWNER' } }))?.id,
          outletId: outlet.id,
          isDefault: true,
        },
      });

      return tenant;
    });

    return tenant;
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) {
    const { page = 1, limit = 20, search, status } = params;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { outlets: true, users: true },
          },
        },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return {
      data: tenants,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        outlets: true,
        _count: {
          select: { outlets: true, users: true, products: true },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }

    return tenant;
  }

  async findBySlug(slug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
      include: {
        outlets: { where: { isActive: true } },
        settings: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }

    return tenant;
  }

  async update(id: string, dto: UpdateTenantDto) {
    const tenant = await this.findById(id);

    if (dto.slug && dto.slug !== tenant.slug) {
      const existing = await this.prisma.tenant.findUnique({
        where: { slug: dto.slug },
      });

      if (existing) {
        throw new ConflictException('Slug sudah digunakan');
      }
    }

    if (dto.domain && dto.domain !== tenant.domain) {
      const existing = await this.prisma.tenant.findUnique({
        where: { domain: dto.domain },
      });

      if (existing) {
        throw new ConflictException('Domain sudah digunakan');
      }
    }

    return this.prisma.tenant.update({
      where: { id },
      data: {
        name: dto.name,
        slug: dto.slug,
        domain: dto.domain,
        logo: dto.logo,
        plan: dto.plan,
        status: dto.status,
        settings: dto.settings,
      },
    });
  }

  async delete(id: string) {
    await this.findById(id);

    await this.prisma.tenant.delete({
      where: { id },
    });

    return { success: true };
  }

  async getSettings(tenantId: string) {
    return this.prisma.tenantSetting.findMany({
      where: { tenantId },
    });
  }

  async updateSetting(tenantId: string, key: string, value: any) {
    return this.prisma.tenantSetting.upsert({
      where: { tenantId_key: { tenantId, key } },
      update: { value },
      create: { tenantId, key, value },
    });
  }
}