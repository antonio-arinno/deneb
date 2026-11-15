import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthSession } from '@core/auth/auth-session.service';
import { apiErrorInterceptor } from '@core/http/api-error.interceptor';

describe('apiErrorInterceptor', () => {
  it('preserves the session on 403 and propagates the response', () => {
    const clear = vi.fn();
    const navigate = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { clear } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let received: unknown;
    const client = TestBed.inject(HttpClient);
    client.get('/api/users').subscribe({ error: (error: unknown) => received = error });
    http.expectOne('/api/users').flush({}, { status: 403, statusText: 'Forbidden' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(clear).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    http.verify();
  });

  it('invalidates a protected 401 session but leaves login 401 local', () => {
    const clear = vi.fn();
    const navigate = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { clear } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const client = TestBed.inject(HttpClient);
    client.get('/api/profile').subscribe({ error: () => undefined });
    http.expectOne('/api/profile').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(clear).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { reason: 'expired' } });

    client.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(clear).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledOnce();
    http.verify();
  });
});
