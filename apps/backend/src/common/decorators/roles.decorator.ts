import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';
export const REQUIRE_TENANT_KEY = 'requireTenant';
export const REQUIRE_OUTLET_KEY = 'requireOutlet';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const Permissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
export const RequireTenant = () => SetMetadata(REQUIRE_TENANT_KEY, true);
export const RequireOutlet = () => SetMetadata(REQUIRE_OUTLET_KEY, true);
