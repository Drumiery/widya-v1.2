import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

import { PrismaModule } from './prisma/prisma.module';

import { AuthModule } from './core/auth/auth.module';
import { TenantModule } from './core/tenant/tenant.module';
import { RbacModule } from './core/rbac/rbac.module';
import { BillingModule } from './core/billing/billing.module';

import { ProductsModule } from './modules/products/products.module';
import { StockModule } from './modules/stock/stock.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { CustomersModule } from './modules/customers/customers.module';
import { OutletsModule } from './modules/outlets/outlets.module';
import { SettingsModule } from './modules/settings/settings.module';
import { ReportsModule } from './modules/reports/reports.module';

import configuration from './config/configuration';
import { validationSchema } from './config/validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      envFilePath: ['.env.local', '.env'],
    }),

    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: config.get<number>('RATE_LIMIT_WINDOW_MS') || 900000,
            limit: config.get<number>('RATE_LIMIT_MAX_REQUESTS') || 100,
          },
        ],
      }),
    }),

    PrismaModule,
    AuthModule,
    TenantModule,
    RbacModule,
    BillingModule,
    ProductsModule,
    StockModule,
    TransactionsModule,
    CustomersModule,
    OutletsModule,
    SettingsModule,
    ReportsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  constructor(private configService: ConfigService) {}

  configure(consumer: MiddlewareConsumer) {
    // Tenant middleware to set req.tenant, req.outlet, req.membership
    const tenantMiddleware = (configService: ConfigService) => {
      return async (req: any, _res: any, next: any) => {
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

    consumer.apply(tenantMiddleware(this.configService)).forRoutes('*');
  }
}
