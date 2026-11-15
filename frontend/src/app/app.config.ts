import { ApplicationConfig, importProvidersFrom, provideBrowserGlobalErrorListeners } from '@angular/core';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from '@app/app.routes';
import { authInterceptor } from '@core/http/auth.interceptor';
import { apiErrorInterceptor } from '@core/http/api-error.interceptor';
import { AuthSession } from '@core/auth/auth-session.service';
import { LAYOUT_SESSION } from '@core/auth/layout-session';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    importProvidersFrom(MatSnackBarModule),
    provideRouter(routes),
    { provide: LAYOUT_SESSION, useExisting: AuthSession },
    provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor]))
  ]
};
