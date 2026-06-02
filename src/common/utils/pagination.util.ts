import { PaginationQueryDto } from '../dto/pagination-query.dto';

export const buildPaginationMeta = (total: number, query: PaginationQueryDto) => {
  const totalPages = Math.ceil(total / query.limit) || 1;

  return {
    page: query.page,
    limit: query.limit,
    total,
    totalPages,
    hasNextPage: query.page < totalPages,
    hasPreviousPage: query.page > 1,
  };
};
