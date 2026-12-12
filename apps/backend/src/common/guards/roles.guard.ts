import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, PERMISSIONS_KEY, REQUIRE_TENANT_KEY, REQUIRE_OUTLET_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requireTenant = this.reflector.getAllAndOverride<boolean>(REQUIRE_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requireOutlet = this.reflector.getAllAndOverride<boolean>(REQUIRE_OUTLET_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const membership = request.membership;

    if (!user) {
      throw new ForbiddenException('User tidak ditemukan');
    }

    // Check tenant requirement
    if (requireTenant && !request.tenant) {
      throw new ForbiddenException('Tenant context diperlukan');
    }

    // Check outlet requirement
    if (requireOutlet && !request.outlet) {
      throw new ForbiddenException('Outlet context diperlukan');
    }

    // Check roles
    if (requiredRoles && requiredRoles.length > 0) {
      const userRole = membership?.role?.name;
      const hasRole = requiredRoles.some((role) => userRole === role);
      if (!hasRole) {
        throw new ForbiddenException(`Role diperlukan: ${requiredRoles.join(', ')}`);
      }
    }

    // Check permissions
    if (requiredPermissions && requiredPermissions.length > 0) {
      const userPermissions = membership?.role?.permissions || [];
      const hasPermission = requiredPermissions.every((perm) =>
        userPermissions.includes(perm)
      );
      if (!hasPermission) {
        throw new ForbiddenException(`Permission diperlukan: ${requiredPermissions.join(', ')}`);
      }
    }

    return true;
  }
}