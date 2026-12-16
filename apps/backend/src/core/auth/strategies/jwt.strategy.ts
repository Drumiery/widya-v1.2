import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';
import type { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => req?.cookies?.accessToken,
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        memberships: {
          where: { tenantId: payload.tenantId },
          include: { role: true, outlet: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User tidak ditemukan');
    }

    if (!user.memberships || user.memberships.length === 0) {
      throw new UnauthorizedException('User tidak memiliki membership di tenant ini');
    }

    // Return all memberships for the tenant, plus default marker
    const defaultMembership = user.memberships.find((m) => m.isDefault) || user.memberships[0];

    return {
      sub: user.id,
      email: user.email,
      userId: user.id,
      tenantId: payload.tenantId,
      membership: defaultMembership,
      allMemberships: user.memberships,
    };
  }
}
