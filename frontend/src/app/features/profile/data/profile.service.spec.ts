import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProfileService } from '@features/profile/data/profile.service';

describe('ProfileService request contracts', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads and updates the same profile endpoint', () => {
    service.profile().subscribe();
    http.expectOne('/api/profile').flush({});
    const profile = { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test' };
    service.updateProfile(profile).subscribe();
    const update = http.expectOne('/api/profile');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual(profile);
    update.flush(profile);
  });

  it('preserves the password-change method and payload', () => {
    service.changePassword('old-test-password', 'new-test-password').subscribe();
    const request = http.expectOne('/api/profile/password');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ currentPassword: 'old-test-password', newPassword: 'new-test-password' });
    request.flush(null);
  });

  it('loads the authenticated user attendance history with server-side pagination', () => {
    service.attendanceHistory(1, 10).subscribe();
    const request = http.expectOne('/api/attendance/history?page=1&size=10');
    expect(request.request.method).toBe('GET');
    request.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0 });
  });
});
