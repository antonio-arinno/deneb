export interface AttendanceHistoryRecord {
  readonly localDate: string;
  readonly clockInAt: string;
  readonly clockOutAt: string | null;
}

export interface AttendanceHistoryPage {
  readonly content: AttendanceHistoryRecord[];
  readonly totalElements: number;
  readonly totalPages: number;
  readonly size: number;
  readonly number: number;
}
