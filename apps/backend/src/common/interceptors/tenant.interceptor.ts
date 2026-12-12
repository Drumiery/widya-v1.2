import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    // Log tenant context for debugging
    if (request.tenant) {
      console.log(`[Tenant] ${request.tenant.id} - ${request.tenant.name} (${request.tenant.slug})`);
    }

    if (request.outlet) {
      console.log(`[Outlet] ${request.outlet.id} - ${request.outlet.name} (${request.outlet.code})`);
    }

    if (request.membership) {
      console.log(`[Membership] User: ${request.user?.id}, Role: ${request.membership.role?.name}`);
    }

    return next.handle().pipe(
      tap(() => {
        // Post-processing if needed
      }),
    );
  }
}