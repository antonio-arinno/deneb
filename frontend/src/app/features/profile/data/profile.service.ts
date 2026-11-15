import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AttendanceHistoryPage } from '@shared/models/attendance.models';
import { User } from '@shared/models/user.models';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  profile() {
    return this.http.get<User>('/api/profile');
  }

  attendanceHistory(page: number, size: number) {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<AttendanceHistoryPage>('/api/attendance/history', { params });
  }

  updateProfile(profile: Pick<User, 'email' | 'firstName' | 'lastName'>) {
    return this.http.put<User>('/api/profile', profile);
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<void>('/api/profile/password', { currentPassword, newPassword });
  }
}
