import { Copy, CopyMode, PublicUser, RequestStatus } from './book';

/** Paper de l'usuari actual en una sol·licitud (el calcula l'API). */
export type RequestRole = 'lector' | 'propietari';

/** Canvi d'estat de l'historial; is_automatic: l'ha fet el sistema. */
export interface RequestEvent {
  status: RequestStatus;
  is_automatic: boolean;
  created_at: string;
}

/** Sol·licitud tal com la retorna l'API (BookRequestResource). */
export interface BookRequest {
  id_book_request: number;
  mode: CopyMode;
  loan_weeks: number | null;
  status: RequestStatus;
  due_date: string | null;
  role: RequestRole;
  created_at: string;
  updated_at: string;
  copy?: Copy; // amb el llibre (copy.book)
  requester?: PublicUser;
  owner?: PublicUser;
  events?: RequestEvent[];
}

/** Accions de canvi d'estat (rutes POST /requests/{id}/<acció>). */
export type RequestAction = 'accept' | 'reject' | 'deliver' | 'return' | 'cancel';

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pendent: 'Pendent',
  acceptada: 'Acceptada',
  en_prestec: 'En préstec',
  finalitzada: 'Finalitzada',
  rebutjada: 'Rebutjada',
  cancellada: 'Cancel·lada',
};

/** Quines accions pot fer cada paper en cada estat (el mateix que comprova l'API). */
export function availableActions(request: BookRequest): RequestAction[] {
  if (request.role === 'propietari') {
    switch (request.status) {
      case 'pendent':
        return ['accept', 'reject'];
      case 'acceptada':
        return ['deliver', 'cancel'];
      case 'en_prestec':
        return ['return'];
      default:
        return [];
    }
  }
  return request.status === 'pendent' || request.status === 'acceptada' ? ['cancel'] : [];
}

/** «Préstec · 2 setmanes» o «Donació». */
export function requestTerms(request: Pick<BookRequest, 'mode' | 'loan_weeks'>): string {
  return request.mode === 'donacio' ? 'Donació' : `Préstec · ${request.loan_weeks} setmanes`;
}

/** L'altra persona de la sol·licitud (per al lector, el propietari; i a l'inrevés). */
export function otherPerson(request: BookRequest): PublicUser | undefined {
  return request.role === 'lector' ? request.owner : request.requester;
}

/** «Marta Rius» → «Marta» (textos més propers: «Ara cal que la Marta l'accepti»). */
export function firstName(user: PublicUser | undefined): string {
  return user?.name.trim().split(/\s+/)[0] ?? '';
}
