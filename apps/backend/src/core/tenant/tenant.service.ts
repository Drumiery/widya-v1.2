import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as argon2 from 'argon2';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Injectable()
export class TenantService {
  constructor(private prisma: PrismaService) {}

  async createTenant(dto: CreateTenantDto) {
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });

    if (existingTenant) {
      throw new ConflictException('Slug tenant sudah digunakan');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.ownerEmail },
    });

    if (existingUser) {
      throw new ConflictException('Email owner sudah terdaftar');
    }

    const hashedPassword = await argon2.hash(dto.ownerPassword);

    return this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          domain: dto.domain,
          logo: dto.logo,
          status: 'ACTIVE',
          plan: 'FREE',
        },
      });

      const outlet = await tx.outlet.create({
        data: {
          tenantId: tenant.id,
          name: dto.outletName || 'Cabang Utama',
          code: 'MAIN',
          isMain: true,
        },
      });

      const user = await tx.user.create({
        data: {
          email: dto.ownerEmail,
          password: hashedPassword,
          fullName: dto.ownerName,
          phone: dto.ownerPhone,
          isActive: true,
        },
      });

      const ownerRole = await tx.role.findUnique({
        where: { name: 'OWNER' },
      });

      if (!ownerRole) {
        throw new Error('OWNER role tidak ditemukan');
      }

      await tx.membership.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          roleId: ownerRole.id,
          outletId: outlet.id,
          isDefault: true,
        },
      });

      return {
        tenant,
        outlet,
        owner: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
        },
      };
    });
  }

  async getTenants() {
    return this.prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { outlets: true, users: true } },
      },
    });
  }

  async getTenantById(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        outlets: true,
        settings: true,
        _count: { select: { users: true, outlets: true, products: true } },
      },
    });

    if (!tenant) throw new NotFoundException('Tenant tidak ditemukan');
    return tenant;
  }

  async updateTenant(id: string, dto: UpdateTenantDto) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) throw new NotFoundException('Tenant tidak ditemukan');

    return this.prisma.tenant.update({
      where: { id },
      data: {
        name: dto.name,
        domain: dto.domain,
        logo: dto.logo,
      },
    });
  }

  async getTenantSettings(tenantId: string) {
    return this.prisma.tenantSetting.findMany({
      where: { tenantId },
    });
  }

  async updateSetting(tenantId: string, key: string, value: any) {
    return this.prisma.tenantSetting.upsert({
      where: { tenantId_key: { tenantId, key } },
      create: { tenantId, key, value },
      update: { value },
    });
  }
}
