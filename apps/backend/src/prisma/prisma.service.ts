import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private tenantContext: string | null = null;

  constructor(private configService: ConfigService) {
    super({
      log: [
        { level: 'query', emit: 'event' },
        { level: 'error', emit: 'stdout' },
        { level: 'warn', emit: 'stdout' },
      ],
      datasources: {
        db: {
          url: configService.get<string>('DATABASE_URL'),
        },
      },
    });

    // Enable query logging in development
    if (configService.get<string>('NODE_ENV') === 'development') {
      this.$on('query', (e: any) => {
        this.logger.debug(`Query: ${e.query} - Params: ${e.params} - Duration: ${e.duration}ms`);
      });
    }
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database connected');

    // Enable multi-tenancy middleware
    this.$use(this.tenantMiddleware());
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  // Set tenant context for current request
  setTenantContext(tenantId: string | null) {
    this.tenantContext = tenantId;
  }

  getTenantContext(): string | null {
    return this.tenantContext;
  }

  // Multi-tenancy middleware - automatically filters by tenantId
  private tenantMiddleware() {
    return async (params: Prisma.MiddlewareParams, next: (params: Prisma.MiddlewareParams) => Promise<any>) => {
      // Skip for non-model operations
      if (!params.model) {
        return next(params);
      }

      // Models that don't require tenant filtering
      const skipModels = ['Tenant', 'User', 'Role', 'Subscription', 'SystemSetting'];
      if (skipModels.includes(params.model)) {
        return next(params);
      }

      const tenantId = this.tenantContext;

      if (tenantId) {
        // Add tenantId filter to all queries
        if (params.action === 'findUnique' || params.action === 'findFirst') {
          params.args.where = {
            ...params.args.where,
            tenantId,
          };
        } else if (params.action === 'findMany') {
          params.args.where = {
            ...params.args.where,
            tenantId,
          };
        } else if (params.action === 'create') {
          params.args.data = {
            ...params.args.data,
            tenantId,
          };
        } else if (params.action === 'update' || params.action === 'updateMany') {
          params.args.where = {
            ...params.args.where,
            tenantId,
          };
        } else if (params.action === 'delete' || params.action === 'deleteMany') {
          params.args.where = {
            ...params.args.where,
            tenantId,
          };
        } else if (params.action === 'count') {
          params.args.where = {
            ...params.args.where,
            tenantId,
          };
        }
      }

      return next(params);
    };
  }

  // Helper methods for common operations
  async cleanDatabase() {
    if (this.configService.get('NODE_ENV') === 'production') {
      throw new Error('Cannot clean database in production');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => typeof this[key as keyof this] === 'object' && key !== '$connect' && key !== '$disconnect'
    ) as string[];

    for (const model of models) {
      if (this[model as keyof this] && typeof this[model as keyof this] === 'object' && 'deleteMany' in this[model as keyof this]) {
        await (this[model as keyof this] as any).deleteMany();
      }
    }
  }

  // Transaction helper
  async transaction<T>(callback: (prisma: PrismaClient) => Promise<T>): Promise<T> {
    return this.$transaction(callback, {
      maxWait: 5000,
      timeout: 10000,
    });
  }
}