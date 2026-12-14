import { Prisma } from '@prisma/client';

export function buildPrismaWhere(search?: string, fields: string[] = []) {
  if (!search) return {};
  return {
    OR: fields.map((field) => ({
      [field]: { contains: search, mode: 'insensitive' as const },
    })),
  };
}

export function buildPrismaOrderBy(params: { sort?: string; order?: string }) {
  const { sort = 'createdAt', order = 'desc' } = params;
  return { [sort]: order };
}

export function paginate<T>(data: T[], total: number, params: { page: number; limit: number; sort?: string; order?: string }) {
  return {
    data,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit),
      sort: params.sort,
      order: params.order,
    },
  };
}
