import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Public = () => SetMetadata('isPublic', true);
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const Permissions = (...permissions: string[]) => SetMetadata('permissions', permissions);
export const RequireTenant = () => SetMetadata('requireTenant', true);
export const RequireOutlet = () => SetMetadata('requireOutlet', true);