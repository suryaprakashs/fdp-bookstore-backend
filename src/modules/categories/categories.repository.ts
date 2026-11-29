import { DatabaseSync } from 'node:sqlite';

export interface CategoryRow {
  id: string; parent_id: string | null; name: string; slug: string;
  sort_order: number; is_deleted: number; version: number;
  created_at: string; updated_at: string;
}

export class CategoryRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAll(): CategoryRow[] {
    return this.db.prepare(
      `SELECT * FROM categories WHERE is_deleted=0 ORDER BY sort_order, name`
    ).all() as unknown as CategoryRow[];
  }

  findById(id: string): CategoryRow | undefined {
    return this.db.prepare(
      `SELECT * FROM categories WHERE id=? AND is_deleted=0`
    ).get(id) as unknown as CategoryRow | undefined;
  }

  findBySlug(slug: string): CategoryRow | undefined {
    return this.db.prepare(
      `SELECT * FROM categories WHERE slug=? AND is_deleted=0`
    ).get(slug) as unknown as CategoryRow | undefined;
  }

  countBooksByCategory(categoryId: string, inStock?: boolean): number {
    const stockClause = inStock ? ' AND b.stock_quantity > 0' : '';
    const r = this.db.prepare(
      `SELECT COUNT(*) as cnt FROM books b
       LEFT JOIN book_categories bc ON bc.book_id = b.id
       WHERE (b.primary_category_id=? OR bc.category_id=?)
         AND b.is_active=1 AND b.is_deleted=0${stockClause}`
    ).get(categoryId, categoryId) as unknown as { cnt: number };
    return r.cnt;
  }

  findBooksByCategory(categoryId: string, sortBy: string, sortOrder: string, limit: number, off: number, inStock?: boolean): unknown[] {
    const stockClause = inStock ? ' AND b.stock_quantity > 0' : '';
    const allowedSort: Record<string, string> = {
      price: 'b.price', avgRating: 'b.avg_rating', bestSellerRank: 'b.best_seller_rank', title: 'b.title',
    };
    const col = allowedSort[sortBy] ?? 'b.best_seller_rank';
    const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';
    return this.db.prepare(
      `SELECT DISTINCT b.* FROM books b
       LEFT JOIN book_categories bc ON bc.book_id = b.id
       WHERE (b.primary_category_id=? OR bc.category_id=?)
         AND b.is_active=1 AND b.is_deleted=0${stockClause}
       ORDER BY ${col} ${dir} LIMIT ? OFFSET ?`
    ).all(categoryId, categoryId, limit, off) as unknown[];
  }

  create(data: { id: string; parentId: string | null; name: string; slug: string; sortOrder: number; createdBy: string }): CategoryRow {
    this.db.prepare(
      `INSERT INTO categories (id, parent_id, name, slug, sort_order, created_by, updated_by)
       VALUES (?,?,?,?,?,?,?)`
    ).run(data.id, data.parentId, data.name, data.slug, data.sortOrder, data.createdBy, data.createdBy);
    return this.findById(data.id) as CategoryRow;
  }

  update(id: string, data: Partial<{ name: string; slug: string; parentId: string | null; sortOrder: number }>, updatedBy: string): CategoryRow | undefined {
    const fields: string[] = [];
    const vals: (string | number | null)[] = [];
    if (data.name !== undefined)      { fields.push('name=?');       vals.push(data.name); }
    if (data.slug !== undefined)      { fields.push('slug=?');       vals.push(data.slug); }
    if ('parentId' in data)           { fields.push('parent_id=?');  vals.push(data.parentId ?? null); }
    if (data.sortOrder !== undefined) { fields.push('sort_order=?'); vals.push(data.sortOrder); }
    if (!fields.length) return this.findById(id);
    fields.push('version=version+1', 'updated_by=?');
    vals.push(updatedBy, id);
    this.db.prepare(`UPDATE categories SET ${fields.join(',')} WHERE id=? AND is_deleted=0`).run(...vals);
    return this.findById(id);
  }

  softDelete(id: string): void {
    this.db.prepare(`UPDATE categories SET is_deleted=1, version=version+1 WHERE id=?`).run(id);
  }
}
