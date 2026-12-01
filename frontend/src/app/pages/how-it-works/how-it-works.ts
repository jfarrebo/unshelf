import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/**
 * Com funciona (ruta /com-funciona). Amplia l'apartat «Com funciona?» de l'inici: les maneres
 * de compartir, els passos de cada costat (amb els estats que es veuen a «Les meves sol·licituds»)
 * i unes quantes bones pràctiques. Sense disseny a Figma: reutilitza els passos numerats de l'inici
 * i hi afegeix targetes per a les maneres de compartir i una graella de consells (how-it-works.scss).
 */
@Component({
  selector: 'app-how-it-works',
  imports: [RouterLink],
  templateUrl: './how-it-works.html',
  styleUrl: './how-it-works.scss',
})
export class HowItWorks {
  protected readonly auth = inject(AuthService);
}
