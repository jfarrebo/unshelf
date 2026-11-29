import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith } from 'rxjs';
import { AdminSummary } from '../../core/models/admin';
import { LoadState } from '../../core/models/load-state';
import { AdminService } from '../../core/services/admin.service';

/**
 * Panell d'administració (Figma «Administració · Panell»). Ruta /admin (authGuard + adminGuard).
 *
 * Resum amb tres comptadors i les àrees de gestió: usuaris i llibres i exemplars.
 * («Gèneres» és de la segona iteració: els gèneres es creen amb el seeder.)
 */
@Component({
  selector: 'app-admin',
  imports: [RouterLink, DatePipe],
  templateUrl: './admin.html',
  styleUrl: './admin.scss',
})
export class Admin {
  private readonly admin = inject(AdminService);

  /** Data del resum (els comptadors són els d'ara mateix). */
  protected readonly today = new Date();

  private readonly state = toSignal(
    this.admin.summary().pipe(
      map((data): LoadState<AdminSummary> => ({ status: 'ok', data })),
      catchError(() => of<LoadState<AdminSummary>>({ status: 'error' })),
      startWith<LoadState<AdminSummary>>({ status: 'loading' }),
    ),
    { initialValue: { status: 'loading' } as LoadState<AdminSummary> },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly failed = computed(() => this.state().status === 'error');
  protected readonly summary = computed(() => {
    const state = this.state();
    return state.status === 'ok' ? state.data : null;
  });

  /** «1 exemplar» / «2 exemplars»… */
  protected plural(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
  }
}
