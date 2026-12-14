import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';

interface TenantRequest extends Request {
  tenant?: any;
  outlet?: any;
  membership?: any;
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name);

  constructor(private configService: ConfigService) {}

  async use(req: TenantRequest, _res: Response, next: NextFunction) {
    try {
      // Extract tenant from header or subdomain
      const tenantId = req.headers['x-tenant-id'] as string;
      const subdomain = this.extractSubdomain(req);

      // For development, allow demo tenant
      if (process.env.NODE_ENV === 'development' && !tenantId && !subdomain) {
        req.tenant = {
          id: 'demo-tenant-id',
          name: 'Demo Tenant',
          slug: 'demo',
          status: 'ACTIVE',
        };
        req.outlet = {
          id: 'demo-outlet-id',
          name: 'Demo Outlet',
          code: 'DEMO001',
          tenantId: 'demo-tenant-id',
        };
        req.membership = {
          userId: 'demo-user-id',
          tenantId: 'demo-tenant-id',
          outletId: 'demo-outlet-id',
          role: { name: 'OWNER', permissions: ['*'] },
        };
        return next();
      }

      // In production, validate tenant from header or subdomain
      if (tenantId) {
        // Validate tenant exists and is active
        // This would typically call TenantService
        req.tenant = { id: tenantId }; // Placeholder - actual validation in service
      }

      // Extract outlet if provided
      const outletId = req.headers['x-outlet-id'] as string;
      if (outletId) {
        req.outlet = { id: outletId };
      }

      // Extract membership from user context (set by auth guard)
      // This is populated after JWT validation
    } catch (error) {
      this.logger.error('Tenant middleware error', error);
    }

    next();
  }

  private extractSubdomain(req: Request): string | null {
    const host = req.headers.host || '';
    const baseDomain = this.configService.get<string>('BASE_DOMAIN') || 'widya.app';

    if (host.endsWith(`.${baseDomain}`)) {
      return host.replace(`.${baseDomain}`, '');
    }

    return null;
  }
}
