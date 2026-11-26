import { registerLocaleData } from '@angular/common';
import localeCa from '@angular/common/locales/ca';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AuthService } from './core/services/auth.service';

// Dates i números en català (p. ex. «27 d'octubre de 2026») amb el DatePipe
registerLocaleData(localeCa);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'ca' },
    provideRouter(
      routes,
      // Els paràmetres de ruta (p. ex. :slug) arriben als components com a input()
      withComponentInputBinding(),
      // En canviar de pàgina es torna a dalt; amb «enrere» es recupera la posició anterior
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(AuthService).loadUser()),
  ],
};
