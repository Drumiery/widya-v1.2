import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        memberships: {
          include: { role: true, outlet: true, tenant: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Akun tidak aktif');
    }

    const isPasswordValid = await argon2.verify(user.password, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('User tidak memiliki akses ke tenant manapun');
    }

    const accessToken = this.generateAccessToken(user.id, membership.tenantId);
    const refreshToken = this.generateRefreshToken(user.id, membership.tenantId);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        avatar: user.avatar,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
      },
      membership: {
        id: membership.id,
        tenant: membership.tenant,
        role: membership.role,
        outlet: membership.outlet,
        isDefault: membership.isDefault,
      },
      accessToken,
      refreshToken,
    };
  }

  async register(dto: RegisterDto) {
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { slug: dto.tenantSlug },
    });

    if (existingTenant) {
      throw new ConflictException('Tenant slug sudah digunakan');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const hashedPassword = await argon2.hash(dto.password);

    const result = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.tenantName || dto.tenantSlug,
          slug: dto.tenantSlug,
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
          email: dto.email,
          password: hashedPassword,
          fullName: dto.fullName,
          phone: dto.phone,
          isActive: true,
        },
      });

      const ownerRole = await tx.role.findUnique({
        where: { name: 'OWNER' },
      });

      if (!ownerRole) {
        throw new Error('OWNER role tidak ditemukan');
      }

      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          roleId: ownerRole.id,
          outletId: outlet.id,
          isDefault: true,
        },
        include: { role: true, outlet: true },
      });

      return { user, tenant, outlet, membership };
    });

    const accessToken = this.generateAccessToken(result.user.id, result.membership.tenantId);
    const refreshToken = this.generateRefreshToken(result.user.id, result.membership.tenantId);

    await this.prisma.session.create({
      data: {
        userId: result.user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        phone: result.user.phone,
        avatar: result.user.avatar,
        isActive: result.user.isActive,
        lastLoginAt: result.user.lastLoginAt,
        createdAt: result.user.createdAt,
      },
      membership: result.membership,
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(dto: { refreshToken: string }) {
    const session = await this.prisma.session.findUnique({
      where: { token: dto.refreshToken },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token tidak valid atau kedaluwarsa');
    }

    const membership = await this.prisma.membership.findFirst({
      where: { userId: session.userId, isDefault: true },
      include: { role: true, outlet: true, tenant: true },
    });

    if (!membership) {
      throw new UnauthorizedException('User tidak memiliki membership default');
    }

    await this.prisma.session.delete({ where: { id: session.id } });

    const accessToken = this.generateAccessToken(session.userId, membership.tenantId);
    const refreshToken = this.generateRefreshToken(session.userId, membership.tenantId);

    await this.prisma.session.create({
      data: {
        userId: session.userId,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.session.deleteMany({
        where: { userId, token: refreshToken },
      });
    }
  }

  async logoutAll(userId: string) {
    await this.prisma.session.deleteMany({ where: { userId } });
  }

  private generateAccessToken(userId: string, tenantId: string): string {
    return this.jwtService.sign(
      { sub: userId, tenantId },
      {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m',
      },
    );
  }

  private generateRefreshToken(userId: string, tenantId: string): string {
    return this.jwtService.sign(
      { sub: userId, tenantId },
      {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d',
      },
    );
  }
}
