import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';

import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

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
          include: {
            tenant: true,
            role: true,
            outlet: true,
          },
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

    // Get default membership or first active one
    const membership = user.memberships.find((m) => m.isDefault) || user.memberships[0];

    if (!membership) {
      throw new UnauthorizedException('User tidak memiliki akses ke tenant manapun');
    }

    // Update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.generateTokens(user, membership);

    // Save refresh token
    await this.prisma.session.create({
      data: {
        userId: user.id,
        token: tokens.refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: this.sanitizeUser(user),
      membership: this.sanitizeMembership(membership),
      ...tokens,
    };
  }

  async register(dto: RegisterDto) {
    // Check if user exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email sudah terdaftar');
    }

    // Check if tenant exists (by slug)
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: dto.tenantSlug },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }

    if (tenant.status !== 'ACTIVE') {
      throw new BadRequestException('Tenant tidak aktif');
    }

    // Check if user already member of tenant
    const existingMembership = await this.prisma.membership.findFirst({
      where: {
        user: { email: dto.email },
        tenantId: tenant.id,
      },
    });

    if (existingMembership) {
      throw new ConflictException('User sudah terdaftar di tenant ini');
    }

    // Hash password
    const hashedPassword = await argon2.hash(dto.password);

    // Create user and membership in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
          fullName: dto.fullName,
          phone: dto.phone,
        },
      });

      // Get OWNER role
      const ownerRole = await tx.role.findFirst({
        where: { name: 'OWNER' },
      });

      // Get main outlet
      const mainOutlet = await tx.outlet.findFirst({
        where: { tenantId: tenant.id, isMain: true },
      });

      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          tenantId: tenant.id,
          roleId: ownerRole?.id,
          outletId: mainOutlet?.id,
          isDefault: true,
        },
        include: {
          tenant: true,
          role: true,
          outlet: true,
        },
      });

      return { user, membership };
    });

    const tokens = await this.generateTokens(result.user, result.membership);

    await this.prisma.session.create({
      data: {
        userId: result.user.id,
        token: tokens.refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: this.sanitizeUser(result.user),
      membership: this.sanitizeMembership(result.membership),
      ...tokens,
    };
  }

  async refreshToken(dto: RefreshTokenDto) {
    const session = await this.prisma.session.findUnique({
      where: { token: dto.refreshToken },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException('Refresh token tidak valid');
    }

    if (session.expiresAt < new Date()) {
      await this.prisma.session.delete({ where: { id: session.id } });
      throw new UnauthorizedException('Refresh token kedaluwarsa');
    }

    const user = session.user;
    if (!user.isActive) {
      throw new UnauthorizedException('Akun tidak aktif');
    }

    // Get membership
    const membership = await this.prisma.membership.findFirst({
      where: { userId: user.id, isDefault: true },
      include: { tenant: true, role: true, outlet: true },
    });

    if (!membership) {
      throw new UnauthorizedException('User tidak memiliki membership aktif');
    }

    // Delete old session
    await this.prisma.session.delete({ where: { id: session.id } });

    // Generate new tokens
    const tokens = await this.generateTokens(user, membership);

    // Create new session
    await this.prisma.session.create({
      data: {
        userId: user.id,
        token: tokens.refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return tokens;
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.session.deleteMany({
        where: { userId, token: refreshToken },
      });
    } else {
      await this.prisma.session.deleteMany({ where: { userId } });
    }
  }

  async logoutAll(userId: string) {
    await this.prisma.session.deleteMany({ where: { userId } });
  }

  async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            tenant: true,
            role: true,
            outlet: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return user;
  }

  private async generateTokens(user: any, membership: any) {
    const payload = {
      sub: user.id,
      email: user.email,
      tenantId: membership.tenantId,
      outletId: membership.outletId,
      role: membership.role?.name,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(
      { sub: user.id, type: 'refresh' },
      {
        secret: this.configService.get('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      },
    );

    return { accessToken, refreshToken };
  }

  private sanitizeUser(user: any) {
    const { password, ...sanitized } = user;
    return sanitized;
  }

  private sanitizeMembership(membership: any) {
    return {
      id: membership.id,
      tenant: membership.tenant,
      role: membership.role,
      outlet: membership.outlet,
      isDefault: membership.isDefault,
    };
  }
}