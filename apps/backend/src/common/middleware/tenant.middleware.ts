import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';

interface TenantRequest extends Request {
  tenant?: any;
  outlet?: any;
  membership?: any;
}

export const tenantMiddleware = (configService: ConfigService) => {
  return async (req: any, _res: Response, next: NextFunction) => {
    try {
      const tenantId = req.headers['x-tenant-id'] as string;
      const host = req.headers.host || '';
      const baseDomain = configService.get<string>('BASE_DOMAIN') || 'widya.app';
      
      let subdomain = null;
      if (host.endsWith(`.${baseDomain}`)) {
        subdomain = host.replace(`.${baseDomain}`, '');
      }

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

      if (tenantId) {
        req.tenant = { id: tenantId };
      }

      const outletId = req.headers['x-outlet-id'] as string;
      if (outletId) {
        req.outlet = { id: outletId };
      }
    } catch (error) {
      console.error('Tenant middleware error:', error);
    }

    next();
  };
};
