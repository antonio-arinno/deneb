import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@app/app.routes';
import { AuthSession } from '@core/auth/auth-session.service';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { PrivateLayoutComponent } from '@layout/private/private-layout.component';
import { PublicLayoutComponent } from '@layout/public/public-layout.component';
import { of, Observable } from 'rxjs';

describe('lazy feature route contracts', () => {
  let session: { token: string | null; isAdmin: () => boolean; refreshIdentity: () => Observable<undefined> };
  let router: Router;
  let http: HttpTestingController;

  beforeEach(() => {
    session = { token: null, isAdmin: () => false, refreshIdentity: () => of(undefined) };
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes), provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthSession, useValue: session },
      { provide: LAYOUT_SESSION, useValue: { displayName: 'Test User', administrator: false, clear: () => undefined } },
      { provide: MatSnackBar, useValue: { open: vi.fn() } }
    ] });
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('opens the public welcome instead of login and retains auth paths', async () => {
    expect(routes[1].component).toBe(PrivateLayoutComponent);
    expect(routes[2].component).toBe(PublicLayoutComponent);
    await router.navigateByUrl('/');
    expect(router.url).toBe('/');
    await router.navigateByUrl('/auth/register');
    expect(router.url).toBe('/auth/register');
    await router.navigateByUrl('/unknown');
    expect(router.url).toBe('/');
  });

  it('blocks anonymous access to every user screen', async () => {
    for (const path of ['/home', '/profile', '/users', '/users/new', '/users/7',
      '/contracts', '/contracts/new', '/contracts/7']) {
      await router.navigateByUrl(path);
      expect(router.url).toBe(`/auth/login?returnUrl=${encodeURIComponent(path)}`);
    }
  });

  it('guards child-to-child navigation after permissions change', async () => {
    session.token = 'test-only-token';
    session.isAdmin = () => true;
    await router.navigateByUrl('/users');
    expect(router.url).toBe('/users');
    await router.navigateByUrl('/users/new');
    expect(router.url).toBe('/users/new');
    await router.navigateByUrl('/contracts');
    expect(router.url).toBe('/contracts');
    await router.navigateByUrl('/contracts/new');
    expect(router.url).toBe('/contracts/new');
    session.isAdmin = () => false;
    await router.navigateByUrl('/users/7');
    expect(router.url).toBe('/home');
    await router.navigateByUrl('/contracts/7');
    expect(router.url).toBe('/home');
  });

  it('opens private home when returning to the root with a valid session', async () => {
    session.token = 'test-only-token';
    await router.navigateByUrl('/');
    expect(router.url).toBe('/home');
    await router.navigateByUrl('/unknown');
    expect(router.url).toBe('/home');
  });
});
