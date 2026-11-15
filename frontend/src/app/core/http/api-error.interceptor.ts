import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthSession } from '@core/auth/auth-session.service';
import { NotificationService } from '@core/notifications/notification.service';
import { requestErrorMessage } from './api-error-mapping';

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  const notifications = inject(NotificationService);
  return next(request).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && /(?:^|\/)api\//.test(request.url)) {
      const isAuthRequest = request.url.includes('/api/auth/');
      const authorization = request.headers.get('Authorization');
      const belongsToCurrentSession = !authorization || authorization === `Bearer ${auth.token}`;
      if (error.status === 401 && !isAuthRequest && belongsToCurrentSession) {
        auth.clear();
        void router.navigate(['/auth/login'], { queryParams: { reason: 'expired' } });
      }
      if (error.status === 403 && !isAuthRequest && belongsToCurrentSession
          && auth.token && !request.url.endsWith('/api/profile')) {
        const wasAdmin = auth.isAdmin();
        return auth.refreshIdentity().pipe(
          catchError((cause: unknown) => {
            notifications.error(requestErrorMessage(cause, 'No se pudieron actualizar los permisos. Vuelve a intentarlo.'));
            return throwError(() => error);
          }),
          switchMap(() => {
            if (wasAdmin && !auth.isAdmin() && /^\/users(?:\/|$|\?)/.test(router.url)) {
              void router.navigateByUrl('/home');
            }
            return throwError(() => error);
          }),
        );
      }
    }
    return throwError(() => error);
  }));
};
