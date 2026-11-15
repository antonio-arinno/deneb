import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { attendanceTime } from '@core/attendance/attendance-time';

export type AttendanceDecision = 'confirm' | 'leave' | 'cancel' | 'retry';
export type AttendanceDialogKind = 'reopen' | 'finish' | 'recorded' | 'error';

export interface AttendanceDialogData {
  kind: AttendanceDialogKind;
  clockOutAt?: string;
}

@Component({
  standalone: true,
  imports: [MatButtonModule, MatDialogModule],
  templateUrl: './attendance-dialog.component.html',
  styleUrl: './attendance-dialog.component.scss',
})
export class AttendanceDialogComponent {
  readonly data = inject<AttendanceDialogData>(MAT_DIALOG_DATA);
  readonly clockOutTime = this.data.clockOutAt ? attendanceTime(this.data.clockOutAt) : null;
}
