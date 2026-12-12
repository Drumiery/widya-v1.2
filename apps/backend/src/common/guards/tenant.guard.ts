import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_TENANT_KEY, REQUIRE_OUTLET_KEY } from '../decorators/roles.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireTenant = this.reflector.getAllAndOverride<boolean>(REQUIRE_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requireOutlet = this.reflector.getAllAndOverride<boolean>(REQUIRE_OUTLET_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();

    if (requireTenant && !request.tenant) {
      throw new ForbiddenException('Tenant context diperlukan untuk endpoint ini');
    }

    if (requireOutlet && !request.outlet) {
      throw new ForbiddenException('Outlet context diperlukan untuk endpoint ini');
    }

    // Validate tenant membership
    if (request.tenant && request.membership) {
      if (request.membership.tenantId !== request.tenant.id) {
        throw new ForbiddenException('User tidak terdaftar di tenant ini');
      }
    }

    return true;
  }
}