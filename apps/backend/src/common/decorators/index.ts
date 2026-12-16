import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

// Extend Request type to include custom properties (tenant, outlet, membership)
declare global {
  namespace Express {
    interface User {
      sub: string;
      email: string;
      userId: string;
      tenantId: string;
      isSuperAdmin?: boolean;
      membership?: {
        userId: string;
        tenantId: string;
        outletId?: string;
        role?: {
          name: string;
          permissions: string[];
        };
      };
      allMemberships?: Array<{
        userId: string;
        tenantId: string;
        outletId?: string;
        role?: {
          name: string;
          permissions: string[];
        };
        isDefault: boolean;
        outlet?: { id: string; name: string; code: string };
      }>;
    }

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
      allMemberships?: Array<{
        userId: string;
        tenantId: string;
        outletId?: string;
        role?: {
          name: string;
          permissions: string[];
        };
        isDefault: boolean;
        outlet?: { id: string; name: string; code: string };
      }>;
    }
  }
}

// Define the user type that our JWT strategy returns
export interface JwtUserPayload {
  sub: string;
  email: string;
  userId: string;
  tenantId: string;
  isSuperAdmin?: boolean;
  membership?: {
    userId: string;
    tenantId: string;
    outletId?: string;
    role?: {
      name: string;
      permissions: string[];
    };
  };
  allMemberships?: Array<{
    userId: string;
    tenantId: string;
    outletId?: string;
    role?: {
      name: string;
      permissions: string[];
    };
    isDefault: boolean;
    outlet?: { id: string; name: string; code: string };
  }>;
}

export const CurrentUser = createParamDecorator(
  (data: keyof JwtUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = request.user as JwtUserPayload | undefined;
    return data ? user?.[data] : user;
  },
);

export const CurrentTenant = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    // Priority: explicit tenant header > membership from JWT user > membership from middleware
    const membership = request.user?.membership || request.membership;
    const tenant = request.tenant || (membership ? { id: membership.tenantId } : undefined);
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

export const CurrentAllMemberships = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    // Priority: request.allMemberships (set by JwtTenantGuard) > request.user.allMemberships (from JwtStrategy)
    const allMemberships = request.allMemberships || request.user?.allMemberships;
    return data ? allMemberships?.map((m) => m[data]) : allMemberships;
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
