import { DatabaseSync } from 'node:sqlite';

export interface BookRow {
  id: string; isbn13: string; title: string; subtitle: string | null; description: string | null;
  publisher_id: string; primary_category_id: string; price: number; discount_price: number | null;
  cover_image_url: string | null; delivery_days_min: number; delivery_days_max: number;
  stock_quantity: number; avg_rating: number; review_count: number; best_seller_rank: number | null;
  is_active: number; is_deleted: number; version: number; created_at: string; updated_at: string;
  created_by: string | null;
}

export interface BookSummaryDto {
  id: string; isbn13: string; title: string; subtitle: string | null;
  authors: { id: string; fullName: string; slug: string }[];
  publisher: { id: string; name: string; slug: string } | null;
  primaryCategory: { id: string; name: string; slug: string } | null;
  price: number; discountPrice: number | null; coverImageUrl: string | null;
  avgRating: number; reviewCount: number; stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  deliveryDaysMin: number; deliveryDaysMax: number;
}

export interface BookDetailDto extends BookSummaryDto {
  description: string | null;
  bestSellerRank: number | null;
  isActive: boolean;
  deliveryEarliestDate: string;
  deliveryLatestDate: string;
  tags: { id: string; name: string; slug: string }[];
  createdAt: string;
  updatedAt: string;
}

function stockStatus(qty: number): 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' {
  if (qty > 10) return 'IN_STOCK';
  if (qty > 0)  return 'LOW_STOCK';
  return 'OUT_OF_STOCK';
}

function addDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export class BookRepository {
  constructor(private readonly db: DatabaseSync) {}

  // ── Helpers ───────────────────────────────────────────────────────────────
  private getAuthors(bookId: string) {
    return this.db.prepare(
      `SELECT a.id, a.full_name, a.slug FROM authors a
       JOIN book_authors ba ON ba.author_id=a.id
       WHERE ba.book_id=? ORDER BY ba.author_order`
    ).all(bookId) as unknown as { id: string; full_name: string; slug: string }[];
  }

  private getPublisher(publisherId: string) {
    return this.db.prepare(`SELECT id, name, slug FROM publishers WHERE id=?`).get(publisherId) as unknown as { id: string; name: string; slug: string } | undefined;
  }

  private getCategory(categoryId: string) {
    return this.db.prepare(`SELECT id, name, slug FROM categories WHERE id=?`).get(categoryId) as unknown as { id: string; name: string; slug: string } | undefined;
  }

  private getTagCategories(bookId: string) {
    return this.db.prepare(
      `SELECT c.id, c.name, c.slug FROM categories c
       JOIN book_categories bc ON bc.category_id=c.id
       WHERE bc.book_id=?`
    ).all(bookId) as unknown as { id: string; name: string; slug: string }[];
  }

  toSummaryDto(row: BookRow): BookSummaryDto {
    const authors = this.getAuthors(row.id).map(a => ({ id: a.id, fullName: a.full_name, slug: a.slug }));
    const publisher = this.getPublisher(row.publisher_id) ?? null;
    const primaryCategory = this.getCategory(row.primary_category_id) ?? null;
    return {
      id: row.id, isbn13: row.isbn13, title: row.title, subtitle: row.subtitle,
      authors, publisher, primaryCategory,
      price: row.price, discountPrice: row.discount_price, coverImageUrl: row.cover_image_url,
      avgRating: row.avg_rating, reviewCount: row.review_count,
      stockStatus: stockStatus(row.stock_quantity),
      deliveryDaysMin: row.delivery_days_min, deliveryDaysMax: row.delivery_days_max,
    };
  }

  toDetailDto(row: BookRow): BookDetailDto {
    const summary = this.toSummaryDto(row);
    const tags = this.getTagCategories(row.id);
    return {
      ...summary,
      description: row.description,
      bestSellerRank: row.best_seller_rank,
      isActive: row.is_active === 1,
      deliveryEarliestDate: addDays(row.delivery_days_min),
      deliveryLatestDate: addDays(row.delivery_days_max),
      tags,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // ── Queries ───────────────────────────────────────────────────────────────
  findById(id: string): BookRow | undefined {
    return this.db.prepare(`SELECT * FROM books WHERE id=? AND is_deleted=0`).get(id) as unknown as BookRow | undefined;
  }

  findByIsbn(isbn: string): BookRow | undefined {
    return this.db.prepare(`SELECT * FROM books WHERE isbn13=? AND is_deleted=0`).get(isbn) as unknown as BookRow | undefined;
  }

  count(where: string, params: unknown[]): number {
    const r = this.db.prepare(`SELECT COUNT(*) as cnt FROM books b
      LEFT JOIN book_authors ba ON ba.book_id=b.id
      LEFT JOIN book_categories bc ON bc.book_id=b.id
      WHERE ${where}`).get(...(params as Parameters<typeof this.db.prepare>)) as unknown as { cnt: number };
    return r.cnt;
  }

  findMany(where: string, params: unknown[], orderCol: string, orderDir: string, limit: number, off: number): BookRow[] {
    return this.db.prepare(
      `SELECT DISTINCT b.* FROM books b
       LEFT JOIN book_authors ba ON ba.book_id=b.id
       LEFT JOIN book_categories bc ON bc.book_id=b.id
       WHERE ${where}
       ORDER BY ${orderCol} ${orderDir} LIMIT ? OFFSET ?`
    ).all(...(params as Parameters<typeof this.db.prepare>), limit, off) as unknown as BookRow[];
  }

  findRelated(bookId: string): BookRow[] {
    return this.db.prepare(
      `SELECT b.* FROM books b
       JOIN book_related br ON br.related_book_id=b.id
       WHERE br.book_id=? AND b.is_active=1 AND b.is_deleted=0
       ORDER BY br.sort_order LIMIT 10`
    ).all(bookId) as unknown as BookRow[];
  }

  // ── Writes ────────────────────────────────────────────────────────────────
  create(data: {
    id: string; isbn13: string; title: string; subtitle?: string | null; description?: string | null;
    publisherId: string; primaryCategoryId: string; price: number; discountPrice?: number | null;
    coverImageUrl?: string | null; deliveryDaysMin: number; deliveryDaysMax: number;
    stockQuantity: number; createdBy: string;
  }): BookRow {
    this.db.prepare(
      `INSERT INTO books (id, isbn13, title, subtitle, description, publisher_id, primary_category_id,
         price, discount_price, cover_image_url, delivery_days_min, delivery_days_max, stock_quantity, created_by, updated_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(data.id, data.isbn13, data.title, data.subtitle ?? null, data.description ?? null,
      data.publisherId, data.primaryCategoryId, data.price, data.discountPrice ?? null,
      data.coverImageUrl ?? null, data.deliveryDaysMin, data.deliveryDaysMax, data.stockQuantity,
      data.createdBy, data.createdBy);
    return this.findById(data.id) as BookRow;
  }

  setAuthors(bookId: string, authorIds: string[]): void {
    this.db.prepare(`DELETE FROM book_authors WHERE book_id=?`).run(bookId);
    for (let i = 0; i < authorIds.length; i++) {
      this.db.prepare(`INSERT OR IGNORE INTO book_authors (book_id, author_id, author_order) VALUES (?,?,?)`).run(bookId, authorIds[i], i + 1);
    }
  }

  setTagCategories(bookId: string, categoryIds: string[]): void {
    this.db.prepare(`DELETE FROM book_categories WHERE book_id=?`).run(bookId);
    for (const cid of categoryIds) {
      this.db.prepare(`INSERT OR IGNORE INTO book_categories (book_id, category_id) VALUES (?,?)`).run(bookId, cid);
    }
  }

  update(id: string, data: Partial<{
    title: string; subtitle: string | null; description: string | null;
    publisherId: string; primaryCategoryId: string; price: number; discountPrice: number | null;
    coverImageUrl: string | null; deliveryDaysMin: number; deliveryDaysMax: number;
    stockQuantity: number; isActive: boolean;
  }>, updatedBy: string): BookRow | undefined {
    const fields: string[] = [];
    const vals: unknown[] = [];
    const map: Record<string, string> = {
      title: 'title', subtitle: 'subtitle', description: 'description',
      publisherId: 'publisher_id', primaryCategoryId: 'primary_category_id',
      price: 'price', discountPrice: 'discount_price', coverImageUrl: 'cover_image_url',
      deliveryDaysMin: 'delivery_days_min', deliveryDaysMax: 'delivery_days_max',
      stockQuantity: 'stock_quantity', isActive: 'is_active',
    };
    for (const [k, col] of Object.entries(map)) {
      if (k in data) { fields.push(`${col}=?`); vals.push((data as Record<string, unknown>)[k] ?? null); }
    }
    if (!fields.length) return this.findById(id);
    fields.push('version=version+1', 'updated_by=?');
    vals.push(updatedBy, id);
    this.db.prepare(`UPDATE books SET ${fields.join(',')} WHERE id=? AND is_deleted=0`).run(...(vals as Parameters<typeof this.db.prepare>));
    return this.findById(id);
  }

  softDelete(id: string): void {
    this.db.prepare(`UPDATE books SET is_deleted=1, is_active=0, version=version+1 WHERE id=?`).run(id);
  }

  decrementStock(bookId: string, qty: number): void {
    this.db.prepare(`UPDATE books SET stock_quantity=stock_quantity-? WHERE id=? AND stock_quantity>=?`).run(qty, bookId, qty);
  }

  incrementStock(bookId: string, qty: number): void {
    this.db.prepare(`UPDATE books SET stock_quantity=stock_quantity+? WHERE id=?`).run(qty, bookId);
  }

  updateRating(bookId: string, avgRating: number, reviewCount: number): void {
    this.db.prepare(`UPDATE books SET avg_rating=?, review_count=? WHERE id=?`).run(avgRating, reviewCount, bookId);
  }
}
