import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthSession } from '@core/auth/auth-session.service';
import { adminGuard, authGuard } from '@core/auth/auth.guard';
import { of, firstValueFrom, Observable } from 'rxjs';
import { NotificationService } from '@core/notifications/notification.service';

describe('route guards', () => {
  let session: { token: string | null; isAdmin: () => boolean; refreshIdentity: () => Observable<undefined> };
  let router: Router;

  beforeEach(() => {
    session = { token: null, isAdmin: () => false, refreshIdentity: () => of(undefined) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthSession, useValue: session },
        { provide: NotificationService, useValue: { error: () => undefined } },
      ]
    });
    router = TestBed.inject(Router);
  });

  it('redirects anonymous visitors to login and preserves their intended path', () => {
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/profile' } as RouterStateSnapshot));
    expect(result).toEqual(router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: '/profile' } }));
  });

  it('allows an authenticated administrator and redirects a regular user away from admin pages', async () => {
    session.token = 'present';
    session.isAdmin = () => true;
    expect(await firstValueFrom(TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<unknown>))
      .toBe(true);

    session.isAdmin = () => false;
    expect(await firstValueFrom(TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<unknown>))
      .toEqual(router.parseUrl('/home'));
  });

  it('sends anonymous visitors away from administrator pages to login', () => {
    expect(TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)))
      .toEqual(router.parseUrl('/auth/login'));
  });
});
