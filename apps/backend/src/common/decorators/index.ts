import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

// Extend Request type to include custom properties
declare global {
  namespace Express {
    interface Request {
      tenant?: {
        id: string;
        name?: string;
        slug?: string;
        status?: string;
        [key: string]: any;
      };
      outlet?: {
        id: string;
        name?: string;
        code?: string;
        tenantId?: string;
        [key: string]: any;
      };
      membership?: {
        userId: string;
        tenantId: string;
        outletId?: string;
        role?: {
          name: string;
          permissions: string[];
        };
        [key: string]: any;
      };
      authUser?: {
        sub: string;
        email: string;
        [key: string]: any;
      };
    }
  }
}

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = request.authUser;
    return data ? user?.[data] : user;
  },
);

export const CurrentTenant = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const tenant = request.tenant;
    return data ? tenant?.[data] : tenant;
  },
);

export const CurrentOutlet = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const outlet = request.outlet;
    return data ? outlet?.[data] : outlet;
  },
);

export const CurrentMembership = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const membership = request.membership;
    return data ? membership?.[data] : membership;
  },
);

// Re-export from roles.decorator
export {
  IS_PUBLIC_KEY,
  ROLES_KEY,
  PERMISSIONS_KEY,
  REQUIRE_TENANT_KEY,
  REQUIRE_OUTLET_KEY,
  Public,
  Roles,
  Permissions,
  RequireTenant,
  RequireOutlet,
} from './roles.decorator';
