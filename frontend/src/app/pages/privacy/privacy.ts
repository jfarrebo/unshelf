import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/config/site';

/**
 * Política de privacitat (ruta /privacitat). Enllaçada des del registre, on cal acceptar-la.
 * Segueix l'esquema de l'article 13 del RGPD: responsable, dades, finalitats, base legal,
 * destinataris, conservació i drets. Descriu el que fa realment l'aplicació (p. ex. el codi postal
 * només serveix per trobar llibres a prop i no es mostra mai a altres persones).
 */
@Component({
  selector: 'app-privacy',
  imports: [DatePipe, RouterLink],
  templateUrl: './privacy.html',
})
export class Privacy {
  protected readonly site = SITE;
}
