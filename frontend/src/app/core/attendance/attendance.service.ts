import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export type AttendanceResult = 'OPEN' | 'CLOSED' | 'REOPENED' | 'RECORDED' | 'ALREADY_RECORDED';

export interface AttendanceDay {
  result: AttendanceResult;
  workDate: string;
  clockInAt: string;
  clockOutAt?: string;
}

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/attendance/today';

  access() {
    return this.http.post<AttendanceDay>(`${this.url}/access`, null);
  }

  today() {
    return this.http.get<AttendanceDay | null>(this.url);
  }

  reopen() {
    return this.http.post<AttendanceDay>(`${this.url}/reopen`, null);
  }

  finish() {
    return this.http.post<AttendanceDay>(`${this.url}/clock-out`, null);
  }
}
