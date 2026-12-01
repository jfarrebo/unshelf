import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/config/site';

/**
 * Avís legal (ruta /avis-legal). Informació general que demana la LSSI (Llei 34/2002) sobre qui
 * és responsable del lloc i en quines condicions es fa servir. Unshelf és un projecte acadèmic
 * sense ànim de lucre (TFM de la UOC).
 */
@Component({
  selector: 'app-legal-notice',
  imports: [DatePipe, RouterLink],
  templateUrl: './legal-notice.html',
})
export class LegalNotice {
  protected readonly site = SITE;
}
