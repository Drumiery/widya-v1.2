import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';

@Injectable()
export class RbacService {
  constructor(private prisma: PrismaService) {}

  async createRole(_tenantId: string, dto: CreateRoleDto) {
    const existingRole = await this.prisma.role.findFirst({
      where: { name: dto.name, isSystem: false },
    });

    if (existingRole) {
      throw new ConflictException('Role dengan nama ini sudah ada');
    }

    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions,
        isSystem: dto.isSystem || false,
      },
    });
  }

  async getRoles(_tenantId: string) {
    return this.prisma.role.findMany({
      where: {
        OR: [
          { isSystem: true },
        ],
      },
      include: {
        _count: { select: { memberships: true } },
      },
    });
  }

  async getRole(_tenantId: string, id: string) {
    const role = await this.prisma.role.findFirst({
      where: { id, isSystem: false },
    });
    if (!role) throw new NotFoundException('Role tidak ditemukan');
    return role;
  }

  async assignRole(tenantId: string, dto: AssignRoleDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });
    if (!user) throw new Error('User tidak ditemukan');

    const role = await this.prisma.role.findUnique({
      where: { id: dto.roleId },
    });
    if (!role) throw new Error('Role tidak ditemukan');

    if (dto.outletId) {
      const outlet = await this.prisma.outlet.findFirst({
        where: { id: dto.outletId, tenantId },
      });
      if (!outlet) throw new Error('Outlet tidak ditemukan');
    }

    return this.prisma.membership.upsert({
      where: {
        userId_tenantId_outletId: {
          userId: dto.userId,
          tenantId,
          outletId: dto.outletId || '',
        },
      },
      create: {
        userId: dto.userId,
        tenantId,
        roleId: dto.roleId,
        outletId: dto.outletId,
        isDefault: dto.isDefault || false,
      },
      update: {
        roleId: dto.roleId,
        outletId: dto.outletId,
        isDefault: dto.isDefault,
      },
      include: { role: true, outlet: true, tenant: true },
    });
  }

  async getUserRoles(tenantId: string, userId: string) {
    return this.prisma.membership.findMany({
      where: { userId, tenantId },
      include: { role: true, outlet: true },
    });
  }

  async getPermissions(_tenantId: string) {
    const roles = await this.prisma.role.findMany({
      where: {
        OR: [
          { isSystem: true },
        ],
      },
      select: { name: true, permissions: true },
    });

    const allPermissions = new Set<string>();
    for (const role of roles) {
      for (const perm of role.permissions) {
        allPermissions.add(perm);
      }
    }

    return Array.from(allPermissions).sort();
  }
}
