import { Component, Injectable, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { attendanceTime } from '@core/attendance/attendance-time';
import { AttendanceHistoryRecord } from '@shared/models/attendance.models';

const madridDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

@Injectable()
class AttendancePaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Fichajes por página';
  override nextPageLabel = 'Página siguiente';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primera página';
  override lastPageLabel = 'Última página';
  override getRangeLabel = (page: number, size: number, length: number): string => {
    if (length === 0 || size === 0) return `0 de ${length}`;
    const start = page * size;
    return `${start + 1}–${Math.min(start + size, length)} de ${length}`;
  };
}

@Component({
  selector: 'app-attendance-history',
  standalone: true,
  imports: [MatButtonModule, MatCardModule, MatChipsModule, MatPaginatorModule, MatProgressBarModule, MatTableModule],
  templateUrl: './attendance-history.component.html',
  styleUrl: './attendance-history.component.scss',
  providers: [{ provide: MatPaginatorIntl, useClass: AttendancePaginatorIntl }],
})
export class AttendanceHistoryComponent {
  readonly records = input<AttendanceHistoryRecord[]>([]);
  readonly totalElements = input(0);
  readonly pageIndex = input(0);
  readonly pageSize = input(20);
  readonly loading = input(false);
  readonly error = input('');
  readonly pageChanged = output<PageEvent>();
  readonly retry = output<void>();
  readonly columns = ['localDate', 'clockInAt', 'clockOutAt', 'duration'];
  readonly trackRecord = (_index: number, record: AttendanceHistoryRecord): string => record.localDate;

  protected date(localDate: string): string {
    const [year, month, day] = localDate.split('-');
    return `${day}/${month}/${year}`;
  }

  protected time(instant: string): string {
    return attendanceTime(instant);
  }

  protected isToday(localDate: string): boolean {
    const parts = madridDateFormatter.formatToParts(new Date());
    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    const day = parts.find(part => part.type === 'day')?.value;
    return localDate === `${year}-${month}-${day}`;
  }

  protected duration(record: AttendanceHistoryRecord): string {
    if (!record.clockOutAt) return '';
    const totalMinutes = Math.floor(
      (Date.parse(record.clockOutAt) - Date.parse(record.clockInAt)) / 60_000,
    );
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  }
}
