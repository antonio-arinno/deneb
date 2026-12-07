import { Component, DestroyRef, inject, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { PageEvent } from '@angular/material/paginator';
import { ProfileService } from '@features/profile/data/profile.service';
import { AuthSession } from '@core/auth/auth-session.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { RequestStateService } from '@core/ui/request-state.service';
import { PasswordChangeRequest, UserView } from '@shared/models/identity.models';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';
import { AttendanceHistoryComponent } from '@shared/ui/attendance-history/attendance-history.component';
import { AttendanceHistoryPage } from '@shared/models/attendance.models';

@Component({
  standalone: true,
  imports: [UserCardComponent, AttendanceHistoryComponent],
  templateUrl: './profile.component.html',
})
export class ProfileComponent {
  @ViewChild('profileCard') private profileCard?: UserCardComponent;
  private readonly api = inject(ProfileService);
  private readonly auth = inject(AuthSession);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formStates = inject(FormStateService);
  private readonly requestStates = inject(RequestStateService);
  protected readonly user = signal<UserView | null>(null);
  protected readonly loadingState = this.requestStates.createState();
  protected readonly profileState = this.formStates.createState();
  protected readonly passwordState = this.formStates.createState();
  protected readonly attendancePage = signal<AttendanceHistoryPage | null>(null);
  protected readonly attendanceState = this.requestStates.createState();
  protected readonly attendancePageIndex = signal(0);
  protected readonly attendancePageSize = signal(20);

  constructor() {
    this.loadProfile();
    this.loadAttendance(0, this.attendancePageSize());
  }

  protected changeAttendancePage(event: PageEvent): void {
    this.loadAttendance(event.pageIndex, event.pageSize);
  }

  protected loadAttendance(page: number, size: number): void {
    this.attendancePageIndex.set(page);
    this.attendancePageSize.set(size);
    const requestId = this.attendanceState.start();
    this.api.attendanceHistory(page, size).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

  protected saveProfile(profile: Pick<UserView, 'email' | 'firstName' | 'lastName'>): void {
    if (this.profileState.pending()) return;
    const requestId = this.profileState.start();
    this.api.updateProfile(profile).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.user.set(user);
        this.auth.updateUser(user);
        this.profileState.succeed(requestId, 'Perfil actualizado.');
      },
      error: (cause: unknown) => {
        const fieldErrors = serverFieldErrors(cause);
        const hasVisibleFieldError = ['firstName', 'lastName', 'email'].some(field => fieldErrors[field]);
        this.profileState.fail(requestId, hasVisibleFieldError ? ''
          : requestErrorMessage(cause, 'No se pudo actualizar el perfil.'), fieldErrors);
      },
    });
  }

  protected changePassword(request: PasswordChangeRequest): void {
    if (this.passwordState.pending()) return;
    const requestId = this.passwordState.start();
    this.api.changePassword(request.currentPassword, request.newPassword)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.profileCard?.resetPasswordForm();
          this.passwordState.succeed(requestId, 'Contraseña actualizada.');
        },
        error: (cause: unknown) => {
          const fieldErrors = serverFieldErrors(cause);
          const hasVisibleFieldError = ['currentPassword', 'newPassword'].some(field => fieldErrors[field]);
          this.passwordState.fail(requestId, hasVisibleFieldError ? ''
            : requestErrorMessage(cause, 'No se pudo cambiar la contraseña.'), fieldErrors);
        },
      });
  }

  protected loadProfile(): void {
    const requestId = this.loadingState.start();
    this.api.profile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        if (!this.loadingState.isCurrent(requestId)) return;
        this.user.set(user);
        this.auth.updateUser(user);
        this.loadingState.finish(requestId);
      },
      error: (cause: unknown) => {
        this.loadingState.fail(requestId, requestErrorMessage(cause, 'No se pudo cargar el perfil.'));
      },
    });
  }
}
