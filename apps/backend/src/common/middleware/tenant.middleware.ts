import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async use(req: any, _res: Response, next: NextFunction) {
    try {
      const tenantIdHeader = req.headers['x-tenant-id'] as string;
      const outletIdHeader = req.headers['x-outlet-id'] as string;
      const host = req.headers.host || '';
      const baseDomain = this.configService.get<string>('BASE_DOMAIN') || 'widya.app';

      let subdomain = null;
      if (host.endsWith(`.${baseDomain}`)) {
        subdomain = host.replace(`.${baseDomain}`, '');
      }

      // Get user's membership from JWT (attached by JwtAuthGuard)
      const userMembership = req.user?.membership;

      // Determine tenant: priority is header > subdomain > user's default membership
      let tenant = null;
      let tenantSource = '';

      if (tenantIdHeader) {
        tenant = await this.prisma.tenant.findUnique({ where: { id: tenantIdHeader } });
        tenantSource = 'header';
      } else if (subdomain) {
        tenant = await this.prisma.tenant.findUnique({ where: { slug: subdomain } });
        tenantSource = 'subdomain';
      } else if (userMembership?.tenantId) {
        tenant = await this.prisma.tenant.findUnique({ where: { id: userMembership.tenantId } });
        tenantSource = 'membership';
      }

      // SECURITY: If tenant was set via header/subdomain, validate user has access to it
      if (tenant && tenantSource !== 'membership' && userMembership) {
        if (userMembership.tenantId !== tenant.id) {
          // User is trying to access a tenant they don't belong to
          tenant = null;
        }
      }

      if (tenant) {
        req.tenant = {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          status: tenant.status,
        };
      }

      // Determine outlet: header (explicit) > membership.defaultOutlet > tenant's main outlet
      let outlet = null;
      let outletSource = '';

      if (outletIdHeader && tenant) {
        // SECURITY: If outletId header is explicitly provided, validate it strictly
        const outletRecord = await this.prisma.outlet.findUnique({ where: { id: outletIdHeader } });
        if (outletRecord && outletRecord.tenantId === tenant.id) {
          // SECURITY: Validate user has access to this outlet via membership
          if (userMembership?.outletId && userMembership.outletId !== outletRecord.id) {
            // User doesn't have access to this outlet
            outlet = null;
          } else {
            outlet = outletRecord;
            outletSource = 'header';
          }
        } else {
          // Outlet ID provided but not found or doesn't belong to tenant - DO NOT fall back
          // This prevents user from accessing other outlets by providing fake IDs
          outlet = null;
        }
      } else if (userMembership?.outletId && tenant) {
        // No explicit outlet header, use user's default membership outlet
        const outletRecord = await this.prisma.outlet.findUnique({ where: { id: userMembership.outletId } });
        if (outletRecord && outletRecord.tenantId === tenant.id) {
          outlet = outletRecord;
          outletSource = 'membership';
        }
      } else if (!outlet && tenant) {
        // No explicit outlet header and no membership outlet, get tenant's main outlet
        const mainOutlet = await this.prisma.outlet.findFirst({
          where: { tenantId: tenant.id, isMain: true, isActive: true },
        });
        if (mainOutlet) {
          outlet = mainOutlet;
          outletSource = 'main';
        }
      }

      if (outlet) {
        req.outlet = {
          id: outlet.id,
          name: outlet.name,
          code: outlet.code,
          tenantId: outlet.tenantId,
        };
      }
    } catch (error) {
      console.error('Tenant middleware error:', error);
    }

    next();
  }
}
