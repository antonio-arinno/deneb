import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UserService } from '@features/users/data/user.service';

describe('UserService request contracts', () => {
  let service: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('preserves server-side pagination and detail endpoints', () => {
    service.users(2, 10).subscribe();
    const page = http.expectOne('/api/users?page=2&size=10');
    expect(page.request.method).toBe('GET');
    page.flush({ content: [], number: 2, size: 10, totalElements: 0, totalPages: 0 });
    service.user(7).subscribe();
    http.expectOne('/api/users/7').flush({});
  });

  it('preserves creation payload and deletion without tenant overrides', () => {
    const user = { username: 'new-user', email: 'new@example.test', firstName: 'New',
      lastName: 'User', password: 'test-only-password', accessLevel: 'USER' as const };
    service.createUser(user).subscribe();
    const create = http.expectOne('/api/users');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(user);
    expect(create.request.body).not.toHaveProperty('companyId');
    create.flush({ id: 7, ...user });
    service.deleteUser(7).subscribe();
    const remove = http.expectOne('/api/users/7');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });

  it('loads a user attendance history without sending organization information', () => {
    service.attendanceHistory(7, 1, 10).subscribe();
    const request = http.expectOne('/api/users/7/attendance?page=1&size=10');
    expect(request.request.method).toBe('GET');
    expect(request.request.urlWithParams).not.toContain('companyId');
    request.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0 });
  });
});
