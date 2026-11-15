import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthSession } from '@core/auth/auth-session.service';
import { NotificationService } from '@core/notifications/notification.service';
import { requestErrorMessage } from '@core/http/api-error-mapping';
import { catchError, map, of } from 'rxjs';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  if (!auth.token) return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
  if (!auth.needsIdentityRefresh) return true;
  const notifications = inject(NotificationService);
  return auth.refreshIdentity().pipe(
    map(() => true),
    catchError((cause: unknown) => {
      notifications.error(requestErrorMessage(cause, 'No se pudieron comprobar los permisos. Vuelve a intentarlo.'));
      return of(false);
    }),
  );
};

export const welcomeGuard: CanActivateFn = () => {
  return inject(AuthSession).token ? inject(Router).createUrlTree(['/home']) : true;
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  if (!auth.token) return router.createUrlTree(['/auth/login']);
  const notifications = inject(NotificationService);
  return auth.refreshIdentity().pipe(
    map(() => {
      if (auth.isAdmin()) return true;
      notifications.error('No tienes permisos de administración.');
      return router.createUrlTree(['/home']);
    }),
    catchError((cause: unknown) => {
      notifications.error(requestErrorMessage(cause, 'No se pudieron comprobar los permisos. Vuelve a intentarlo.'));
      return of(false);
    }),
  );
};
