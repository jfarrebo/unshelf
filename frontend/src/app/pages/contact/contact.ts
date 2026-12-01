import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/config/site';

/**
 * Contacte (ruta /contacte). Pàgina informativa amb l'adreça de correu: un formulari demanaria
 * enviar correus des del servidor, que queda fora de l'abast d'aquesta iteració.
 * Abans d'escriure, recorda que els dubtes d'una sol·licitud es resolen pel xat.
 */
@Component({
  selector: 'app-contact',
  imports: [RouterLink],
  templateUrl: './contact.html',
})
export class Contact {
  protected readonly site = SITE;
}
