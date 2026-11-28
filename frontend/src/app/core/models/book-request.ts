import { Copy, CopyMode, Paginated, PublicUser, RequestStatus } from './book';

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
  /** Missatge de presentació del lector (el primer del xat). */
  message?: string | null;
  /** Missatges de l'altra persona que encara no he llegit (només a la llista). */
  unread_count?: number;
  role: RequestRole;
  created_at: string;
  updated_at: string;
  copy?: Copy; // amb el llibre (copy.book)
  requester?: PublicUser;
  owner?: PublicUser;
  events?: RequestEvent[];
}

/** Pestanyes de «Les meves sol·licituds»: les que he fet o les que he rebut. */
export type RequestTab = 'enviades' | 'rebudes';

/** Sol·licituds en curs i tancades (agrupen la llista en seccions). */
export const IN_PROGRESS_STATUSES: RequestStatus[] = ['acceptada', 'en_prestec'];
export const CLOSED_STATUSES: RequestStatus[] = ['finalitzada', 'rebutjada', 'cancellada'];

/** GET /api/requests: pàgina de sol·licituds + comptadors de les pestanyes. */
export interface RequestList extends Paginated<BookRequest> {
  counts: Record<RequestTab, number>;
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

/** Color de l'etiqueta d'estat: pendent (avís), en curs (informació), tancada (neutra). */
export function requestStatusTone(status: RequestStatus): string {
  if (status === 'pendent') {
    return 'badge--warning';
  }
  return CLOSED_STATUSES.includes(status) ? 'badge--secondary' : 'badge--info';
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
