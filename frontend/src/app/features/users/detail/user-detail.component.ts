import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserService } from '@features/users/data/user.service';
import { requestErrorMessage } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { RequestStateService } from '@core/ui/request-state.service';
import { UserView } from '@shared/models/identity.models';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';
import { AuthSession } from '@core/auth/auth-session.service';
import { MatDialog } from '@angular/material/dialog';
import { AccessLevelDialogComponent } from './access-level-dialog.component';
import { AccessLevel } from '@shared/models/access-level';
import { finalize } from 'rxjs';
import type { PageEvent } from '@angular/material/paginator';
import { AttendanceHistoryComponent } from '@shared/ui/attendance-history/attendance-history.component';
import { AttendanceHistoryPage } from '@shared/models/attendance.models';

@Component({
  standalone: true,
  imports: [MatButtonModule, RouterLink, UserCardComponent, AttendanceHistoryComponent],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class UserDetailComponent {
  private readonly api = inject(UserService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly user = signal<UserView | null>(null);
  protected readonly requestState = inject(RequestStateService).createState();
  protected readonly deletionState = inject(FormStateService).createState();
  protected readonly accessState = inject(FormStateService).createState();
  protected readonly attendancePage = signal<AttendanceHistoryPage | null>(null);
  protected readonly attendanceState = inject(RequestStateService).createState();
  protected readonly attendancePageIndex = signal(0);
  protected readonly attendancePageSize = signal(20);
  private readonly auth = inject(AuthSession);
  private readonly dialogs = inject(MatDialog);
  private levelDialogOpen = false;
  protected get ownAccount(): boolean { return this.user()?.id === this.auth.currentUser()?.id; }

  protected changeLevel(): void {
    const user = this.user();
    if (!user || this.ownAccount || this.levelDialogOpen || this.requestState.loading()
      || this.accessState.pending() || this.deletionState.pending()) return;
    this.levelDialogOpen = true;
    const dialog = this.dialogs.open<AccessLevelDialogComponent, UserView, AccessLevel>(
      AccessLevelDialogComponent, { data: user, width: '480px', maxWidth: 'calc(100vw - 32px)', panelClass: 'attendance-dialog' });
    dialog.afterClosed().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.levelDialogOpen = false;
      dialog.close();
    })).subscribe(level => {
      if (!level) return;
      const requestId = this.accessState.start();
      this.api.changeAccessLevel(user.id, level, user.accessLevel).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: updated => {
          this.user.set(updated);
          this.accessState.succeed(requestId, 'Nivel de acceso actualizado.');
        },
        error: (cause: unknown) => {
          this.accessState.fail(requestId, requestErrorMessage(cause, 'No se pudo cambiar el nivel de acceso.'));
        },
      });
    });
  }

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      const requestId = this.requestState.start();
      this.requestState.fail(requestId, 'La cuenta solicitada no es válida.');
      return;
    }
    this.loadUser(id);
  }

  protected retry(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isSafeInteger(id) && id > 0) this.loadUser(id);
  }

  protected changeAttendancePage(event: PageEvent): void {
    const user = this.user();
    if (user) this.loadAttendance(user.id, event.pageIndex, event.pageSize);
  }

  protected loadAttendance(id: number, page: number, size: number): void {
    this.attendancePageIndex.set(page);
    this.attendancePageSize.set(size);
    const requestId = this.attendanceState.start();
    this.api.attendanceHistory(id, page, size).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        if (!this.attendanceState.isCurrent(requestId)) return;
        this.attendancePage.set(result);
        this.attendanceState.finish(requestId);
      },
      error: (cause: unknown) => {
        this.attendanceState.fail(requestId,
          requestErrorMessage(cause, 'No se pudo cargar el historial de fichajes.'));
      },
    });
  }

  protected retryAttendance(): void {
    const user = this.user();
    if (user) this.loadAttendance(user.id, this.attendancePageIndex(), this.attendancePageSize());
  }

  private loadUser(id: number): void {
    const requestId = this.requestState.start();
    this.api.user(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        if (!this.requestState.isCurrent(requestId)) return;
        this.user.set(user);
        this.accessState.clear();
        this.requestState.finish(requestId);
        this.loadAttendance(id, 0, this.attendancePageSize());
      },
      error: (cause: unknown) => {
        this.requestState.fail(requestId, requestErrorMessage(cause, 'No se pudo cargar esta cuenta.'));
      },
    });
  }

  protected remove(): void {
    const account = this.user();
    if (!account || this.ownAccount || this.accessState.pending() || this.deletionState.pending()
      || !window.confirm(`¿Deshabilitar al usuario ${account.username}? Perderá el acceso, pero se conservarán sus datos.`)) return;
    const requestId = this.deletionState.start();
    this.api.deleteUser(account.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deletionState.succeed(requestId, 'Usuario deshabilitado.');
        void this.router.navigateByUrl('/users');
      },
      error: (cause: unknown) => {
        this.deletionState.fail(requestId, requestErrorMessage(cause, 'No se pudo deshabilitar el usuario.'));
      },
    });
  }
}
