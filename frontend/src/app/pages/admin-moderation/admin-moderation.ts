import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AdminService } from '../../core/services/admin.service';
import { BooksTab } from './books-tab/books-tab';
import { CopiesTab } from './copies-tab/copies-tab';
import { queryParam } from '../../core/utils/query-param';

/**
 * Moderació de llibres i exemplars (Figma «Administració · Llibres» i «Administració · Exemplars»).
 * Ruta /admin/llibres?pestanya=exemplars&q=…&filtre=…&pagina=….
 *
 * Aquesta pàgina només té la capçalera i les dues pestanyes; cada pestanya és un component
 * amb la seva cerca, els filtres, la llista i les accions (BooksTab i CopiesTab).
 */
@Component({
  selector: 'app-admin-moderation',
  imports: [RouterLink, BooksTab, CopiesTab],
  templateUrl: './admin-moderation.html',
})
export class AdminModeration {
  /** Paràmetres de la URL (withComponentInputBinding). */
  readonly pestanya = input('', { transform: queryParam });
  readonly q = input('', { transform: queryParam });
  readonly filtre = input('', { transform: queryParam });
  readonly pagina = input('', { transform: queryParam });

  protected readonly tab = computed(() => (this.pestanya() === 'exemplars' ? 'exemplars' : 'llibres'));

  /** Comptadors de les pestanyes (els totals no canvien en moderar). Si fallen, no es mostren. */
  protected readonly summary = toSignal(inject(AdminService).summary().pipe(catchError(() => of(null))));
}
