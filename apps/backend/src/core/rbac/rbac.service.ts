import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';

@Injectable()
export class RbacService {
  constructor(private prisma: PrismaService) {}

  // ==================== ROLES ====================

  async createRole(dto: CreateRoleDto) {
    const existing = await this.prisma.role.findUnique({
      where: { name: dto.name },
    });

    if (existing) {
      throw new ConflictException('Role sudah ada');
    }

    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions,
        isSystem: false,
      },
    });
  }

  async findAllRoles() {
    return this.prisma.role.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { memberships: true } },
      },
    });
  }

  async findRoleById(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        memberships: {
          include: { user: true, tenant: true, outlet: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }

    return role;
  }

  async updateRole(id: string, dto: UpdateRoleDto) {
    await this.findRoleById(id);

    return this.prisma.role.update({
      where: { id },
      data: {
        description: dto.description,
        permissions: dto.permissions,
      },
    });
  }

  async deleteRole(id: string) {
    const role = await this.findRoleById(id);

    if (role.isSystem) {
      throw new Error('Tidak bisa menghapus role sistem');
    }

    await this.prisma.role.delete({ where: { id } });
    return { success: true };
  }

  // ==================== MEMBERSHIPS ====================

  async assignRole(dto: AssignRoleDto) {
    const { userId, tenantId, roleId, outletId, isDefault } = dto;

    // Check if user exists
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User tidak ditemukan');

    // Check if tenant exists
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new Error('Tenant tidak ditemukan');

    // Check if role exists
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new Error('Role tidak ditemukan');

    // Check if outlet exists (if provided)
    if (outletId) {
      const outlet = await this.prisma.outlet.findUnique({ where: { id: outletId } });
      if (!outlet || outlet.tenantId !== tenantId) {
        throw new Error('Outlet tidak valid untuk tenant ini');
      }
    }

    // If isDefault, unset other default memberships
    if (isDefault) {
      await this.prisma.membership.updateMany({
        where: { userId, tenantId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.membership.upsert({
      where: { userId_tenantId_outletId: { userId, tenantId, outletId: outletId || '' } },
      update: {
        roleId,
        isDefault: isDefault || false,
      },
      create: {
        userId,
        tenantId,
        roleId,
        outletId,
        isDefault: isDefault || false,
      },
      include: {
        user: true,
        tenant: true,
        role: true,
        outlet: true,
      },
    });
  }

  async removeMembership(userId: string, tenantId: string, outletId?: string) {
    await this.prisma.membership.delete({
      where: {
        userId_tenantId_outletId: {
          userId,
          tenantId,
          outletId: outletId || '',
        },
      },
    });

    return { success: true };
  }

  async getUserMemberships(userId: string) {
    return this.prisma.membership.findMany({
      where: { userId },
      include: {
        tenant: true,
        role: true,
        outlet: true,
      },
    });
  }

  async getTenantMembers(tenantId: string) {
    return this.prisma.membership.findMany({
      where: { tenantId },
      include: {
        user: true,
        role: true,
        outlet: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOutletMembers(outletId: string) {
    return this.prisma.membership.findMany({
      where: { outletId },
      include: {
        user: true,
        role: true,
      },
    });
  }

  // ==================== PERMISSIONS ====================

  getSystemPermissions(): string[] {
    return [
      // Tenant
      'tenant:create',
      'tenant:read',
      'tenant:update',
      'tenant:delete',
      'tenant:settings',

      // User
      'user:create',
      'user:read',
      'user:update',
      'user:delete',
      'user:roles',

      // Outlet
      'outlet:create',
      'outlet:read',
      'outlet:update',
      'outlet:delete',

      // Product
      'product:create',
      'product:read',
      'product:update',
      'product:delete',
      'product:import',
      'product:export',

      // Stock
      'stock:read',
      'stock:adjust',
      'stock:transfer',
      'stock:movement',

      // Transaction
      'transaction:create',
      'transaction:read',
      'transaction:update',
      'transaction:delete',
      'transaction:refund',
      'transaction:void',

      // Payment
      'payment:create',
      'payment:read',
      'payment:refund',

      // Customer
      'customer:create',
      'customer:read',
      'customer:update',
      'customer:delete',
      'customer:debt',

      // Reports
      'report:sales',
      'report:stock',
      'report:customer',
      'report:financial',
      'report:tax',

      // Settings
      'settings:read',
      'settings:update',

      // Cash Session
      'cash:open',
      'cash:close',
      'cash:read',
    ];
  }

  async getRolePermissions(roleId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      select: { permissions: true },
    });

    return role?.permissions || [];
  }
}