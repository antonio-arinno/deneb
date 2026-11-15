import '@angular/compiler';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiErrorInterceptor } from '@core/http/api-error.interceptor';
import { authInterceptor } from '@core/http/auth.interceptor';
import { AuthSession } from '@core/auth/auth-session.service';
import { requestErrorMessage, serverFieldErrors, serverMessage } from '@core/http/api-error-mapping';

describe('AuthSession and authentication interceptor', () => {
  let auth: AuthSession;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open: vi.fn() } }
      ]
    });
    auth = TestBed.inject(AuthSession);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stores a session for the tab and attaches its bearer token to protected requests', () => {
    const accessToken = `runtime-${crypto.randomUUID()}`;
    auth.login('test-user', 'runtime-password').subscribe();
    const login = http.expectOne('/api/auth/login');
    expect(login.request.headers.has('Authorization')).toBe(false);
    login.flush({
      accessToken,
      tokenType: 'Bearer',
      expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'ADMIN' },
      roles: ['ROLE_ADMIN']
    });

    expect(auth.token).toBe(accessToken);
    expect(auth.isAdmin()).toBe(true);
    expect(JSON.parse(sessionStorage.getItem('deneb.session')!).accessToken).toBe(accessToken);
    TestBed.inject(HttpClient).get('/api/profile').subscribe();
    http.expectOne('/api/profile').flush({});
  });

  it('leaves login 401 local and clears a protected 401 without global notifications', () => {
    const snackbar = TestBed.inject(MatSnackBar);
    const router = TestBed.inject(Router);
    auth.accept({
      accessToken: `runtime-${crypto.randomUUID()}`,
      tokenType: 'Bearer',
      expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER' },
      roles: ['ROLE_USER']
    });

    TestBed.inject(HttpClient).post('/api/auth/login', {}).subscribe({
      error: () => undefined
    });
    http.expectOne('/api/auth/login').flush({ message: 'Invalid login' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token).not.toBeNull();
    expect(snackbar.open).not.toHaveBeenCalled();

    const navigate = vi.spyOn(router, 'navigate');
    TestBed.inject(HttpClient).get('/api/profile').subscribe({
      error: () => undefined
    });
    http.expectOne('/api/profile').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token).toBeNull();
    expect(navigate).toHaveBeenCalled();
    expect(snackbar.open).not.toHaveBeenCalled();
  });

  it('preserves a valid session and does not globally notify a forbidden response', () => {
    auth.accept({
      accessToken: `runtime-${crypto.randomUUID()}`, tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER' },
      roles: ['ROLE_USER']
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    TestBed.inject(HttpClient).get('/api/users').subscribe({ error: () => undefined });
    http.expectOne('/api/users').flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne('/api/profile').flush({
      id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER',
    });
    expect(auth.token).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(MatSnackBar).open).not.toHaveBeenCalled();
  });

  it('propagates registration conflicts and field errors for the local form state', () => {
    const fieldErrors = [{ field: 'email', message: 'Email ya registrado' }];
    let received: unknown;
    TestBed.inject(HttpClient).post('/api/auth/register', {}).subscribe({ error: (error: unknown) => received = error });
    http.expectOne('/api/auth/register').flush({ message: 'La cuenta ya existe.', fieldErrors },
      { status: 409, statusText: 'Conflict' });
    expect(received).toHaveProperty('error.fieldErrors', fieldErrors);
    expect(TestBed.inject(MatSnackBar).open).not.toHaveBeenCalled();
  });

  it('maps safe network/server messages without globally notifying and ignores unrelated requests', () => {
    const snackbar = TestBed.inject(MatSnackBar);
    TestBed.inject(HttpClient).get('/api/profile').subscribe({ error: () => undefined });
    const networkError = new HttpErrorResponse({ error: new ProgressEvent('error'), status: 0 });
    http.expectOne('/api/profile').error(new ProgressEvent('error'));
    expect(requestErrorMessage(networkError, 'Error')).toBe('No se pudo conectar con el servidor. Vuelve a intentarlo.');
    TestBed.inject(HttpClient).get('/api/users').subscribe({ error: () => undefined });
    http.expectOne('/api/users').flush({ message: 'Internal SQL details' }, { status: 500, statusText: 'Server Error' });
    const serverError = new HttpErrorResponse({ error: { message: 'Internal SQL details' }, status: 500 });
    expect(requestErrorMessage(serverError, 'Error')).toBe('Se produjo un error en el servidor. Vuelve a intentarlo.');
    TestBed.inject(HttpClient).get('/assets/config.json').subscribe({ error: () => undefined });
    http.expectOne('/assets/config.json').flush({}, { status: 404, statusText: 'Not Found' });
    expect(snackbar.open).not.toHaveBeenCalled();
  });

  it('handles malformed API messages and field errors without breaking error handlers', () => {
    for (const body of ['<html>Error</html>', null, { message: 42, fieldErrors: {} }, { message: '   ', fieldErrors: [null] }]) {
      const error = new HttpErrorResponse({ error: body, status: 400 });
      expect(serverMessage(error, 'Error de solicitud')).toBe('Error de solicitud');
      expect(serverFieldErrors(error)).toEqual({});
    }
  });

  it('deduplicates identity requests and replaces cached ADMIN privileges with the current server level', () => {
    auth.accept({
      accessToken: 'test-only-session', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'ADMIN' },
      roles: ['ROLE_ADMIN'],
    });
    auth.refreshIdentity().subscribe();
    auth.refreshIdentity().subscribe();
    http.expectOne('/api/profile').flush({
      id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER',
    });
    expect(auth.isAdmin()).toBe(false);
    expect(auth.token).toBe('test-only-session');
    expect(JSON.parse(sessionStorage.getItem('deneb.session')!).roles).toEqual(['ROLE_USER']);
  });

  it('refreshes privileges on forbidden requests without replaying the failed operation', () => {
    auth.accept({
      accessToken: 'test-only-session', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'ADMIN' },
      roles: ['ROLE_ADMIN'],
    });
    let error: unknown;
    TestBed.inject(HttpClient).put('/api/users/2/access-level', {}).subscribe({ error: cause => error = cause });
    http.expectOne('/api/users/2/access-level').flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne('/api/profile').flush({
      id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER',
    });
    http.expectNone('/api/users/2/access-level');
    expect(error).toBeInstanceOf(HttpErrorResponse);
    expect(auth.isAdmin()).toBe(false);
    expect(auth.token).not.toBeNull();
  });

  it('reports reconciliation failures without looping or clearing a valid session', () => {
    auth.accept({
      accessToken: 'test-only-session', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'ADMIN' },
      roles: ['ROLE_ADMIN'],
    });
    TestBed.inject(HttpClient).get('/api/users').subscribe({ error: () => undefined });
    http.expectOne('/api/users').flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne('/api/profile').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(TestBed.inject(MatSnackBar).open).toHaveBeenCalledOnce();
    expect(auth.token).not.toBeNull();
  });

  it('does not apply an identity response to a replaced session', () => {
    const user = { id: 1, username: 'test-user', email: 'user@example.test',
      firstName: 'Test', lastName: 'User', accessLevel: 'USER' as const };
    auth.accept({ accessToken: 'first-session', tokenType: 'Bearer', expiresInSeconds: 1800, user, roles: ['ROLE_USER'] });
    let error: unknown;
    auth.refreshIdentity().subscribe({ error: cause => error = cause });
    auth.accept({ accessToken: 'second-session', tokenType: 'Bearer', expiresInSeconds: 1800, user, roles: ['ROLE_USER'] });
    http.expectOne('/api/profile').flush({ ...user, accessLevel: 'ADMIN' });
    expect(error).toBeInstanceOf(Error);
    expect(auth.isAdmin()).toBe(false);
    expect(auth.token).toBe('second-session');
  });

  it('keeps legacy stored sessions usable but requires server reconciliation before protected entry', () => {
    sessionStorage.setItem('deneb.session', JSON.stringify({
      accessToken: 'legacy-session', expiresAt: Date.now() + 1800000, roles: ['ROLE_ADMIN'],
      user: { id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User' },
    }));
    const restored = new AuthSession(TestBed.inject(HttpClient));
    expect(restored.token).toBe('legacy-session');
    expect(restored.needsIdentityRefresh).toBe(true);
    expect(restored.currentUser()?.accessLevel).toBe('ADMIN');
    restored.refreshIdentity().subscribe();
    http.expectOne('/api/profile').flush({
      id: 1, username: 'test-user', email: 'user@example.test', firstName: 'Test', lastName: 'User', accessLevel: 'USER',
    });
    expect(restored.isAdmin()).toBe(false);
    expect(restored.needsIdentityRefresh).toBe(false);
  });

  it('does not clear a replacement session when an old identity request returns 401', () => {
    const user = { id: 1, username: 'test-user', email: 'user@example.test',
      firstName: 'Test', lastName: 'User', accessLevel: 'USER' as const };
    auth.accept({ accessToken: 'first-session', tokenType: 'Bearer', expiresInSeconds: 1800, user, roles: ['ROLE_USER'] });
    auth.refreshIdentity().subscribe({ error: () => undefined });
    auth.accept({ accessToken: 'second-session', tokenType: 'Bearer', expiresInSeconds: 1800, user, roles: ['ROLE_USER'] });
    http.expectOne('/api/profile').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token).toBe('second-session');
  });
});
