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
      const tenantId = req.headers['x-tenant-id'] as string;
      const host = req.headers.host || '';
      const baseDomain = this.configService.get<string>('BASE_DOMAIN') || 'widya.app';

      let subdomain = null;
      if (host.endsWith(`.${baseDomain}`)) {
        subdomain = host.replace(`.${baseDomain}`, '');
      }

      // Find tenant from DB based on tenantId header or subdomain
      let tenant = null;
      if (tenantId) {
        tenant = await this.prisma.tenant.findUnique({
          where: { id: tenantId },
        });
      } else if (subdomain) {
        tenant = await this.prisma.tenant.findUnique({
          where: { slug: subdomain },
        });
      }

      if (tenant) {
        req.tenant = {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          status: tenant.status,
        };
      }

      // Find outlet from DB based on x-outlet-id header
      const outletId = req.headers['x-outlet-id'] as string;
      if (outletId && tenant) {
        const outlet = await this.prisma.outlet.findUnique({
          where: { id: outletId },
        });
        if (outlet && outlet.tenantId === tenant.id) {
          req.outlet = {
            id: outlet.id,
            name: outlet.name,
            code: outlet.code,
            tenantId: outlet.tenantId,
          };
        }
      }

      // If tenant is found but no outlet specified, get the main outlet
      if (tenant && !req.outlet) {
        const mainOutlet = await this.prisma.outlet.findFirst({
          where: { tenantId: tenant.id, isMain: true, isActive: true },
        });
        if (mainOutlet) {
          req.outlet = {
            id: mainOutlet.id,
            name: mainOutlet.name,
            code: mainOutlet.code,
            tenantId: mainOutlet.tenantId,
          };
        }
      }
    } catch (error) {
      console.error('Tenant middleware error:', error);
    }

    next();
  }
}
