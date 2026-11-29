import { randomUUID } from 'node:crypto';
import { CategoryRepository, CategoryRow } from './categories.repository.js';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { paginate, offset } from '../../utils/pagination.js';
import type { BookRepository } from '../books/books.repository.js';

export interface CategoryDto { id: string; parentId: string | null; name: string; slug: string; sortOrder: number; createdAt: string; updatedAt: string; children?: CategoryDto[]; }

function toDto(r: CategoryRow): CategoryDto {
  return { id: r.id, parentId: r.parent_id, name: r.name, slug: r.slug, sortOrder: r.sort_order, createdAt: r.created_at, updatedAt: r.updated_at };
}

export class CategoryService {
  constructor(private readonly repo: CategoryRepository, private readonly bookRepo: BookRepository) {}

  listAll() { return this.repo.findAll().map(toDto); }

  getTree() {
    const all = this.repo.findAll().map(toDto);
    const map = new Map(all.map(c => [c.id, { ...c, children: [] as CategoryDto[] }]));
    const roots: CategoryDto[] = [];
    for (const c of map.values()) {
      if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.children!.push(c);
      else roots.push(c);
    }
    return roots;
  }

  getById(id: string) {
    const r = this.repo.findById(id);
    if (!r) throw new NotFoundError('Category');
    return toDto(r);
  }

  listBooksByCategory(categoryId: string, query: { page: number; limit: number; sortBy: string; sortOrder: string; inStock?: boolean }) {
    const cat = this.repo.findById(categoryId);
    if (!cat) throw new NotFoundError('Category');
    const total = this.repo.countBooksByCategory(categoryId, query.inStock);
    const off = offset(query.page, query.limit);
    const rows = this.repo.findBooksByCategory(categoryId, query.sortBy, query.sortOrder, query.limit, off, query.inStock);
    const books = rows.map(r => this.bookRepo.toSummaryDto(r as Parameters<typeof this.bookRepo.toSummaryDto>[0]));
    return { data: books, meta: paginate(total, query.page, query.limit) };
  }

  create(data: { name: string; slug: string; parentId?: string | null; sortOrder: number }, createdBy: string) {
    const existing = this.repo.findBySlug(data.slug);
    if (existing) throw new ConflictError(`A category with slug '${data.slug}' already exists.`);
    const row = this.repo.create({ id: randomUUID(), parentId: data.parentId ?? null, name: data.name, slug: data.slug, sortOrder: data.sortOrder, createdBy });
    return toDto(row);
  }

  update(id: string, data: Partial<{ name: string; slug: string; parentId: string | null; sortOrder: number }>, updatedBy: string) {
    const existing = this.repo.findById(id);
    if (!existing) throw new NotFoundError('Category');
    if (data.slug && data.slug !== existing.slug) {
      const dup = this.repo.findBySlug(data.slug);
      if (dup) throw new ConflictError(`A category with slug '${data.slug}' already exists.`);
    }
    const updated = this.repo.update(id, data, updatedBy);
    return toDto(updated!);
  }

  softDelete(id: string) {
    const existing = this.repo.findById(id);
    if (!existing) throw new NotFoundError('Category');
    this.repo.softDelete(id);
  }
}
