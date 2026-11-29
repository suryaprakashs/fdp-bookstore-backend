import { randomUUID } from 'node:crypto';
import { BookRepository } from './books.repository.js';
import { NotFoundError, ConflictError, UnprocessableEntityError } from '../../utils/errors.js';
import { paginate, offset } from '../../utils/pagination.js';
import type { z } from 'zod';
import type { BooksListQuerySchema, BookCreateSchema, BookUpdateSchema } from './books.schemas.js';

type ListQuery = z.infer<typeof BooksListQuerySchema>;
type CreateDto = z.infer<typeof BookCreateSchema>;
type UpdateDto = z.infer<typeof BookUpdateSchema>;

const SORT_MAP: Record<string, string> = {
  relevance: 'b.best_seller_rank', price: 'b.price', avgRating: 'b.avg_rating',
  bestSellerRank: 'b.best_seller_rank', title: 'b.title',
};

export class BookService {
  constructor(private readonly repo: BookRepository) {}

  list(q: ListQuery) {
    const conditions: string[] = ['b.is_active=1', 'b.is_deleted=0'];
    const params: unknown[] = [];

    if (q.q) {
      conditions.push(`(b.title LIKE ? OR b.subtitle LIKE ? OR b.isbn13 LIKE ?)`);
      const like = `%${q.q}%`;
      params.push(like, like, like);
    }
    if (q.categoryId) {
      conditions.push(`(b.primary_category_id=? OR bc.category_id=?)`);
      params.push(q.categoryId, q.categoryId);
    }
    if (q.publisherId) { conditions.push(`b.publisher_id=?`); params.push(q.publisherId); }
    if (q.authorId)    { conditions.push(`ba.author_id=?`);    params.push(q.authorId); }
    if (q.minPrice !== undefined) { conditions.push(`b.price>=?`);     params.push(q.minPrice); }
    if (q.maxPrice !== undefined) { conditions.push(`b.price<=?`);     params.push(q.maxPrice); }
    if (q.minRating !== undefined){ conditions.push(`b.avg_rating>=?`); params.push(q.minRating); }
    if (q.inStock)                { conditions.push(`b.stock_quantity>0`); }

    const where = conditions.join(' AND ');
    const col = SORT_MAP[q.sortBy] ?? 'b.best_seller_rank';
    const dir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const total = this.repo.count(where, params);
    const off = offset(q.page, q.limit);
    const rows = this.repo.findMany(where, params, col, dir, q.limit, off);
    return { data: rows.map(r => this.repo.toSummaryDto(r)), meta: paginate(total, q.page, q.limit) };
  }

  getById(id: string) {
    const row = this.repo.findById(id);
    if (!row) throw new NotFoundError('Book');
    return this.repo.toDetailDto(row);
  }

  getRelated(bookId: string) {
    const book = this.repo.findById(bookId);
    if (!book) throw new NotFoundError('Book');
    let related = this.repo.findRelated(bookId);
    // fallback: same primary category if no configured related
    if (!related.length) {
      const rows = this.repo.findMany(
        `b.primary_category_id=? AND b.id!=? AND b.is_active=1 AND b.is_deleted=0`,
        [book.primary_category_id, bookId],
        'b.avg_rating', 'DESC', 10, 0
      );
      related = rows;
    }
    return { data: related.map(r => this.repo.toSummaryDto(r)) };
  }

  create(dto: CreateDto, createdBy: string) {
    if (this.repo.findByIsbn(dto.isbn13)) throw new ConflictError(`Book with ISBN ${dto.isbn13} already exists.`);
    if (dto.discountPrice !== undefined && dto.discountPrice !== null && dto.discountPrice >= dto.price) {
      throw new UnprocessableEntityError('Discount price must be less than the regular price.');
    }
    const id = randomUUID();
    const row = this.repo.create({ id, isbn13: dto.isbn13, title: dto.title, subtitle: dto.subtitle, description: dto.description, publisherId: dto.publisherId, primaryCategoryId: dto.primaryCategoryId, price: dto.price, discountPrice: dto.discountPrice, coverImageUrl: dto.coverImageUrl, deliveryDaysMin: dto.deliveryDaysMin, deliveryDaysMax: dto.deliveryDaysMax, stockQuantity: dto.stockQuantity, createdBy });
    this.repo.setAuthors(id, dto.authorIds);
    if (dto.tagCategoryIds) this.repo.setTagCategories(id, dto.tagCategoryIds);
    return this.repo.toDetailDto(row);
  }

  update(id: string, dto: UpdateDto, updatedBy: string) {
    const existing = this.repo.findById(id);
    if (!existing) throw new NotFoundError('Book');
    if (dto.discountPrice !== undefined && dto.discountPrice !== null) {
      const newPrice = dto.price ?? existing.price;
      if (dto.discountPrice >= newPrice) throw new UnprocessableEntityError('Discount price must be less than the regular price.');
    }
    const { authorIds, tagCategoryIds, ...rest } = dto;
    this.repo.update(id, rest, updatedBy);
    if (authorIds) this.repo.setAuthors(id, authorIds);
    if (tagCategoryIds !== undefined) this.repo.setTagCategories(id, tagCategoryIds);
    return this.repo.toDetailDto(this.repo.findById(id)!);
  }

  softDelete(id: string) {
    if (!this.repo.findById(id)) throw new NotFoundError('Book');
    this.repo.softDelete(id);
  }
}
