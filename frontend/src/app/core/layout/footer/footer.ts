import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

/**
 * Peu del lloc (Figma «Footer»). Alguns enllaços apunten a pàgines que encara no existeixen
 * (catàleg, publicar, pàgines informatives i legals): es crearan a les setmanes següents.
 */
@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly auth = inject(AuthService);
  protected readonly year = new Date().getFullYear();

  /** Autors de les fotos de la pàgina d'inici (Pexels). La llista completa és a docs/credits-imatges.md. */
  protected readonly photoCredits = [
    { author: 'George Milton', url: 'https://www.pexels.com/photo/stack-of-books-on-shelves-at-home-7034601/' },
    { author: 'Beyzanur K.', url: 'https://www.pexels.com/photo/woman-reading-a-book-in-her-room-17609923/' },
    { author: 'cottonbro studio', url: 'https://www.pexels.com/photo/photograph-of-a-person-s-hands-holding-a-book-5364788/' },
    { author: 'Thirdman', url: 'https://www.pexels.com/photo/stacks-of-books-on-the-floor-8012235/' },
    { author: 'Max Bonda', url: 'https://www.pexels.com/photo/photo-of-a-person-s-hands-holding-books-6950928/' },
    { author: 'Ellie Burgin', url: 'https://www.pexels.com/photo/giveaway-books-on-a-carton-box-6526078/' },
    {
      author: 'Dalia Al-Refai',
      url: 'https://www.pexels.com/photo/close-up-of-person-putting-a-book-into-a-wooden-box-with-free-books-17131238/',
    },
  ];
}
