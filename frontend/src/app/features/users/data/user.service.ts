import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { User } from '@shared/models/user.models';
import { AttendanceHistoryPage } from '@shared/models/attendance.models';
import { NewUser, UserPage } from '@features/users/data/user.models';
import { AccessLevel } from '@shared/models/access-level';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  users(page: number, size: number) {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<UserPage>('/api/users', { params });
  }

  user(id: number) {
    return this.http.get<User>(`/api/users/${id}`);
  }

  attendanceHistory(id: number, page: number, size: number) {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<AttendanceHistoryPage>(`/api/users/${id}/attendance`, { params });
  }

  createUser(request: NewUser) {
    return this.http.post<User>('/api/users', request);
  }

  deleteUser(id: number) {
    return this.http.delete<void>(`/api/users/${id}`);
  }

  changeAccessLevel(id: number, accessLevel: AccessLevel, expectedAccessLevel: AccessLevel) {
    return this.http.put<User>(`/api/users/${id}/access-level`, { accessLevel, expectedAccessLevel });
  }
}
