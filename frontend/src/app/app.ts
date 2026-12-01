import { Location } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, Data, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Footer } from './core/layout/footer/footer';
import { Header } from './core/layout/header/header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '[class.is-surface]': 'surfaceBackground()' },
})
export class App {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** Pàgines visitades dins de l'aplicació: si només n'hi ha una, «Enrere» no té on tornar. */
  private navigations = 0;

  /** Dades (data) de la ruta activa, la més interna. */
  private readonly routeData = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((): Data => {
        this.navigations++;
        let route: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
        while (route.firstChild) {
          route = route.firstChild;
        }
        return route.data;
      }),
    ),
    { initialValue: {} as Data },
  );

  /**
   * Fons blanc per a les pàgines que ho indiquen a la ruta (data: { surface: true }),
   * com la portada i el catàleg (Figma); la resta fan servir el gris clar.
   */
  protected readonly surfaceBackground = computed(() => this.routeData()['surface'] === true);

  /**
   * Botó «Enrere» al mòbil i a la tauleta (data: { back: true }). Només a les pàgines que no tenen
   * un enllaç de tornada propi (p. ex. «Tornar a moderació»), perquè no n'hi hagi dos.
   */
  protected readonly showBack = computed(() => this.routeData()['back'] === true);

  /** Torna a la pàgina anterior de l'aplicació; si s'hi ha entrat directament, va a l'inici. */
  protected goBack(): void {
    if (this.navigations > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/']);
    }
  }
}
