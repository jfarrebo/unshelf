import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { queryParam } from '../../core/utils/query-param';
import { returnUrlParams } from '../../core/utils/return-url';

/**
 * Pàgina d'accés (Figma «Accés · Selecció»): l'usuari tria entre crear un compte o iniciar la sessió.
 * És on porta la icona d'usuari de la capçalera quan no hi ha sessió.
 * Si arriba amb ?returnUrl=… (p. ex. des de la fitxa d'un llibre), el passa a les dues opcions.
 */
@Component({
  selector: 'app-access',
  imports: [RouterLink],
  templateUrl: './access.html',
})
export class Access {
  readonly returnUrl = input('', { transform: queryParam });
  protected readonly returnParams = computed(() => returnUrlParams(this.returnUrl()));
}
