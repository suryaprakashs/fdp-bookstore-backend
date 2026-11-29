import { z } from 'zod';
export const CategoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(120),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export const CategoryUpdateSchema = CategoryCreateSchema.partial();
export const CategoryBooksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['price','avgRating','bestSellerRank','title']).default('bestSellerRank'),
  sortOrder: z.enum(['asc','desc']).default('asc'),
  inStock: z.string().optional().transform(v => v === 'true' ? true : v === 'false' ? false : undefined),
});
export const ListCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});
