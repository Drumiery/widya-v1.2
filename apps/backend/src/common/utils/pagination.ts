export interface PaginationParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  search?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export function getPaginationParams(query: any): PaginationParams {
  const page = Math.max(1, parseInt(query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit as string) || 20));
  const sort = query.sort as string || 'createdAt';
  const order = (query.order as 'asc' | 'desc') || 'desc';
  const search = query.search as string || '';

  return { page, limit, sort, order, search };
}

export function paginate<T>(
  data: T[],
  total: number,
  params: PaginationParams,
): PaginatedResult<T> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const totalPages = Math.ceil(total / limit);

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

export function buildPrismaOrderBy(params: PaginationParams): any {
  if (!params.sort) return { createdAt: 'desc' };

  const allowedFields = [
    'createdAt',
    'updatedAt',
    'name',
    'code',
    'email',
    'status',
    'total',
    'quantity',
  ];

  const field = allowedFields.includes(params.sort) ? params.sort : 'createdAt';
  const order = params.order || 'desc';

  return { [field]: order };
}

export function buildPrismaWhere(search: string, searchFields: string[]): any {
  if (!search || searchFields.length === 0) return {};

  return {
    OR: searchFields.map((field) => ({
      [field]: {
        contains: search,
        mode: 'insensitive' as const,
      },
    })),
  };
}
