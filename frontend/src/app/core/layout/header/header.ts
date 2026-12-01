import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { returnUrlParams } from '../../utils/return-url';

/** Pàgines d'accés: la icona d'usuari es mostra activa. */
const ACCESS_PAGES = ['/acces', '/inici-sessio', '/registre'];

/**
 * Capçalera del lloc (Figma «Header»).
 * Mòbil: logotip + usuari a dalt; menú + cercador a sota; el menú obre la navegació.
 * Escriptori (≥ 1024 px, proposta): tot en una fila i la navegació sempre visible.
 * Amb sessió, la icona de perfil obre un desplegable: El meu espai, Edita el perfil i Tanca la sessió.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class Header {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** URL actual com a signal, per decidir quina variant de capçalera es mostra. */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly isAccessPage = computed(() => ACCESS_PAGES.some((page) => this.url().startsWith(page)));
  protected readonly isProfilePage = computed(() => this.url().startsWith('/perfil'));
  /** La icona d'accés (sense sessió) recorda la pàgina actual per tornar-hi després d'entrar. */
  protected readonly accessParams = computed(() => returnUrlParams(this.url()));
  protected readonly menuOpen = signal(false);
  /** Desplegable de la icona de perfil (patró «disclosure»: un botó amb aria-expanded). */
  protected readonly userMenuOpen = signal(false);

  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly userButton = viewChild<ElementRef<HTMLButtonElement>>('userButton');
  private readonly userMenu = viewChild<ElementRef<HTMLElement>>('userMenu');

  constructor() {
    // En canviar de pàgina, el menú i el desplegable es tanquen
    effect(() => {
      this.url();
      this.menuOpen.set(false);
      this.userMenuOpen.set(false);
    });
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  /** Escape tanca el que hi hagi obert i torna el focus al botó que l'ha obert. */
  onEscape(): void {
    if (this.userMenuOpen()) {
      this.userMenuOpen.set(false);
      this.userButton()?.nativeElement.focus();
      return;
    }
    this.closeMenu(true);
  }

  /** Un clic fora del desplegable el tanca. */
  onDocumentClick(event: MouseEvent): void {
    if (this.userMenuOpen() && !this.userMenu()?.nativeElement.contains(event.target as Node)) {
      this.userMenuOpen.set(false);
    }
  }

  /** Si el focus surt del desplegable (p. ex. amb el tabulador), es tanca. */
  onUserMenuFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && !this.userMenu()?.nativeElement.contains(next)) {
      this.userMenuOpen.set(false);
    }
  }

  /** Escape tanca el menú i torna el focus al botó que l'ha obert. */
  closeMenu(returnFocus = false): void {
    if (!this.menuOpen()) {
      return;
    }
    this.menuOpen.set(false);
    if (returnFocus) {
      this.menuButton()?.nativeElement.focus();
    }
  }

  /** El cercador porta al catàleg amb el text com a paràmetre (?q=). */
  search(event: Event, query: string): void {
    event.preventDefault();
    const q = query.trim();
    this.router.navigate(['/llibres'], { queryParams: q ? { q } : {} });
  }

  logout(): void {
    this.userMenuOpen.set(false);
    this.auth.logout().subscribe(() => this.router.navigate(['/']));
  }
}
