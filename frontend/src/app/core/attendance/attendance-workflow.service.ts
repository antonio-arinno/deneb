import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { catchError, finalize, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { AttendanceDay, AttendanceService } from '@core/attendance/attendance.service';
import { requestErrorMessage } from '@core/http/api-error-mapping';
import { NotificationService } from '@core/notifications/notification.service';
import {
  AttendanceDecision, AttendanceDialogComponent, AttendanceDialogData, AttendanceDialogKind,
} from '@shared/ui/attendance-dialog/attendance-dialog.component';

@Injectable({ providedIn: 'root' })
export class AttendanceWorkflow {
  private readonly api = inject(AttendanceService);
  private readonly dialogs = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly dayState = signal<AttendanceDay | null>(null);
  readonly currentDay = this.dayState.asReadonly();

  enter(): Observable<void> {
    this.dayState.set(null);
    return this.api.access().pipe(
      tap(day => this.dayState.set(day)),
      switchMap((day) => day.clockOutAt
        ? this.ask('reopen', day.clockOutAt).pipe(switchMap((decision) =>
          decision === 'confirm' ? this.api.reopen().pipe(
            tap(reopened => this.dayState.set(reopened)), map(() => undefined),
          ) : of(undefined)))
        : of(undefined)),
    );
  }

  signOut(): Observable<boolean> {
    return this.api.today().pipe(
      tap(day => this.dayState.set(day)),
      switchMap((day) => {
        if (!day) return of(true);
        if (day.clockOutAt) return this.alreadyRecorded(day);
        return this.ask('finish').pipe(switchMap((decision) => {
          if (decision === 'leave') return of(true);
          if (decision !== 'confirm') return of(false);
          return this.api.finish().pipe(
            tap(result => this.dayState.set(result)),
            switchMap((result) =>
              result.result === 'ALREADY_RECORDED' ? this.alreadyRecorded(result) : of(true)),
          );
        }));
      }),
      catchError((cause: unknown) => {
        if (cause instanceof HttpErrorResponse && cause.status === 401) return throwError(() => cause);
        this.notifications.error(requestErrorMessage(cause, 'No se pudo confirmar el fichaje.'));
        return this.ask('error').pipe(switchMap((decision) =>
          decision === 'retry' ? this.signOut() : of(decision === 'leave')));
      }),
    );
  }

  private alreadyRecorded(day: AttendanceDay): Observable<boolean> {
    return this.ask('recorded', day.clockOutAt).pipe(map((decision) => decision === 'leave'));
  }

  private ask(kind: AttendanceDialogKind, clockOutAt?: string): Observable<AttendanceDecision | undefined> {
    const dialog = this.dialogs.open<AttendanceDialogComponent, AttendanceDialogData, AttendanceDecision>(
      AttendanceDialogComponent, {
        data: { kind, clockOutAt },
        panelClass: 'attendance-dialog',
        width: '460px',
        maxWidth: 'calc(100vw - 32px)',
        disableClose: true,
      },
    );
    return dialog.afterClosed().pipe(finalize(() => dialog.close()));
  }
}
