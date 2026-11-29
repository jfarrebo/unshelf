import { Paginated } from './book';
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
