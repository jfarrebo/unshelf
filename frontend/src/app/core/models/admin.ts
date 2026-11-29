import { Book, Copy, Language, Paginated } from './book';
import { UserRole } from './user';

/** Comptadors del panell (GET /api/admin/summary). */
export interface AdminSummary {
  users: { active: number; blocked: number; admins: number };
  books: { total: number; featured: number };
  copies: { total: number; removed: number };
}

/** Usuari vist des de l'administració (AdminUserResource): inclou el correu i l'estat del compte. */
export interface AdminUser {
  id_user: number;
  name: string;
  email: string;
  city: string;
  avatar_url: string | null;
  role: UserRole;
  is_blocked: boolean;
  blocked_at: string | null;
  block_reason: string | null;
  copies_count?: number;
  created_at: string;
}

/** Filtres de la llista d'usuaris (?filtre=), tal com els accepta l'API; '' vol dir «Tots». */
export type UserFilter = '' | 'actius' | 'bloquejats';

export interface AdminUserList extends Paginated<AdminUser> {
  counts: { tots: number; actius: number; bloquejats: number };
}

/** Filtres de les llistes de llibres i d'exemplars ('' vol dir «Tots»). */
export type BookFilter = '' | 'destacats';
export type CopyFilter = '' | 'retirats';

export interface AdminBookList extends Paginated<Book> {
  counts: { tots: number; destacats: number };
}

export interface AdminCopyList extends Paginated<Copy> {
  counts: { tots: number; retirats: number };
}

/** Fitxa del llibre tal com l'envia el formulari «Edita la fitxa» (PUT /api/admin/books/{id}). */
export interface BookData {
  title: string;
  author: string;
  isbn: string | null;
  id_genre: number;
  language: Language;
  synopsis: string | null;
  is_featured: boolean;
}

/** Referència visible d'un exemplar: 4 → «EX-0004» (també es pot cercar així). */
export function copyReference(id: number): string {
  return `EX-${String(id).padStart(4, '0')}`;
}
