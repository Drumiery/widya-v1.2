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
import { TenantContextGuard } from './common/guards/tenant-context.guard';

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
            ttl: config.get<number>('RATE_LIMIT_WINDOW_MS') || 60000,
            limit: process.env.NODE_ENV === 'development'
              ? 10000
              : config.get<number>('RATE_LIMIT_MAX_REQUESTS') || 100,
          },
        ],
        skip: () => process.env.NODE_ENV === 'development',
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
    {
      provide: APP_GUARD,
      useClass: TenantContextGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // TenantMiddleware removed - tenant resolution now happens in TenantContextGuard after JWT auth
  }
}
