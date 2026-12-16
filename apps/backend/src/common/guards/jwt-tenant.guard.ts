import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import {
  IS_PUBLIC_KEY,
  REQUIRE_TENANT_KEY,
  REQUIRE_OUTLET_KEY,
} from '../decorators';

@Injectable()
export class JwtTenantGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Step 1: Check if route is public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    // Step 2: Perform JWT authentication (parent class)
    const authResult = await super.canActivate(context);
    if (!authResult) {
      return false;
    }

    // Step 3: Get the authenticated user from request
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.membership) {
      throw new UnauthorizedException('User membership tidak ditemukan');
    }

    // Step 4: Resolve tenant/outlet context based on authenticated user
    await this.resolveTenantContext(request, user.membership);

    // Step 5: Check decorators for required tenant/outlet
    const requireTenant = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_TENANT_KEY,
      [context.getHandler(), context.getClass()],
    );

    const requireOutlet = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_OUTLET_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requireTenant && !request.tenant) {
      throw new ForbiddenException('Tenant context diperlukan untuk endpoint ini');
    }

    if (requireOutlet && !request.outlet) {
      throw new ForbiddenException('Outlet context diperlukan untuk endpoint ini');
    }

    // Step 6: Validate tenant membership
    if (request.tenant && request.membership) {
      if (request.membership.tenantId !== request.tenant.id) {
        throw new ForbiddenException('User tidak terdaftar di tenant ini');
      }
    }

    // Step 7: Validate outlet membership
    if (request.outlet && request.membership?.outletId) {
      if (request.membership.outletId !== request.outlet.id) {
        throw new ForbiddenException('User tidak memiliki akses ke outlet ini');
      }
    }

    return true;
  }

  override handleRequest(err: any, user: any, _info: any) {
    if (err || !user) {
      throw err || new UnauthorizedException('Token tidak valid atau kedaluwarsa');
    }
    return user;
  }

  private async resolveTenantContext(
    request: any,
    userMembership: any,
  ): Promise<void> {
    const tenantIdHeader = request.headers['x-tenant-id'] as string;
    const outletIdHeader = request.headers['x-outlet-id'] as string;
    const host = request.headers.host || '';
    const baseDomain = this.configService.get<string>('BASE_DOMAIN') || 'widya.app';

    let subdomain = null;
    if (host.endsWith(`.${baseDomain}`)) {
      subdomain = host.replace(`.${baseDomain}`, '');
    }

    // Determine tenant: header > subdomain > user's membership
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
      request.tenant = {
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
      const outletRecord = await this.prisma.outlet.findUnique({
        where: { id: outletIdHeader },
      });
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
      const outletRecord = await this.prisma.outlet.findUnique({
        where: { id: userMembership.outletId },
      });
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
      request.outlet = {
        id: outlet.id,
        name: outlet.name,
        code: outlet.code,
        tenantId: outlet.tenantId,
      };
    }

    // Attach membership to request for downstream use
    if (userMembership) {
      request.membership = userMembership;
    }
  }
}