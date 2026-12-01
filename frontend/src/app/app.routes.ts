import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    title: 'Unshelf',
    data: { surface: true }, // fons blanc
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'llibres',
    title: 'Catàleg · Unshelf',
    data: { surface: true, back: true }, // fons blanc; «Enrere» al mòbil
    loadComponent: () => import('./pages/catalog/catalog').then((m) => m.Catalog),
  },
  {
    // El títol definitiu (nom del llibre) el posa la mateixa pàgina en carregar-lo
    path: 'llibres/:slug',
    title: 'Llibre · Unshelf',
    loadComponent: () => import('./pages/book-detail/book-detail').then((m) => m.BookDetail),
  },
  {
    path: 'publicar',
    title: 'Publica un llibre · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/publish/publish').then((m) => m.Publish),
  },
  {
    // Que l'exemplar sigui de l'usuari ho comprova l'API (403); la pàgina ho explica
    path: 'exemplars/:id/editar',
    title: "Edita l'exemplar · Unshelf",
    canActivate: [authGuard],
    loadComponent: () => import('./pages/copy-edit/copy-edit').then((m) => m.CopyEdit),
  },
  {
    path: 'sollicituds',
    title: 'Les meves sol·licituds · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/requests/requests').then((m) => m.Requests),
  },
  {
    // Abans de 'sollicituds/:id': si no, «nova» es prendria com un identificador
    path: 'sollicituds/nova',
    title: 'Sol·licita un exemplar · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/request-new/request-new').then((m) => m.RequestNew),
  },
  {
    path: 'sollicituds/:id',
    title: 'Sol·licitud · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/request-detail/request-detail').then((m) => m.RequestDetail),
  },
  {
    path: 'acces',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Accés · Unshelf',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/access/access').then((m) => m.Access),
  },
  {
    path: 'inici-sessio',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Inicia la sessió · Unshelf',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'registre',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: "Crea el teu compte · Unshelf",
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'perfil',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'El meu espai · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'perfil/editar',
    title: 'Edita el perfil · Unshelf',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile-edit/profile-edit').then((m) => m.ProfileEdit),
  },
  {
    path: 'admin',
    title: 'Administració · Unshelf',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/admin/admin').then((m) => m.Admin),
  },
  {
    path: 'admin/usuaris',
    title: "Gestió d'usuaris · Administració · Unshelf",
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/admin-users/admin-users').then((m) => m.AdminUsers),
  },
  {
    // Pestanyes Llibres i Exemplars (?pestanya=exemplars)
    path: 'admin/llibres',
    title: 'Moderació · Administració · Unshelf',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/admin-moderation/admin-moderation').then((m) => m.AdminModeration),
  },
  {
    // El títol definitiu (amb el nom del llibre) el posa la pàgina en carregar la fitxa
    path: 'admin/llibres/:id/editar',
    title: 'Edita la fitxa · Administració · Unshelf',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/admin-book-edit/admin-book-edit').then((m) => m.AdminBookEdit),
  },
  // Pàgines informatives i legals (enllaçades des de la capçalera, el peu i el registre)
  {
    path: 'com-funciona',
    title: 'Com funciona · Unshelf',
    data: { surface: true, back: true }, // fons blanc, com l'inici (els passos tenen fons gris); «Enrere» al mòbil
    loadComponent: () => import('./pages/how-it-works/how-it-works').then((m) => m.HowItWorks),
  },
  {
    path: 'contacte',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Contacte · Unshelf',
    loadComponent: () => import('./pages/contact/contact').then((m) => m.Contact),
  },
  {
    path: 'avis-legal',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Avís legal · Unshelf',
    loadComponent: () => import('./pages/legal-notice/legal-notice').then((m) => m.LegalNotice),
  },
  {
    path: 'privacitat',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Política de privacitat · Unshelf',
    loadComponent: () => import('./pages/privacy/privacy').then((m) => m.Privacy),
  },
  {
    path: '**',
    data: { back: true }, // «Enrere» al mòbil: la pàgina no té enllaç de tornada propi
    title: 'Pàgina no trobada · Unshelf',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
