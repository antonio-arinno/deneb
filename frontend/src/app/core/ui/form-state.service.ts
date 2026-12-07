import { Injectable, inject, signal } from '@angular/core';
import { NotificationService } from '@core/notifications/notification.service';

export type FieldErrors = Readonly<Record<string, string>>;

export class FormState {
  private readonly pendingState = signal(false);
  private readonly errorState = signal('');
  private readonly fieldErrorsState = signal<FieldErrors>({});
  private requestId = 0;

  readonly pending = this.pendingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly fieldErrors = this.fieldErrorsState.asReadonly();

  constructor(private readonly notification: NotificationService) {}

  start(): number {
    this.requestId++;
    this.pendingState.set(true);
    this.errorState.set('');
    this.fieldErrorsState.set({});
    return this.requestId;
  }

  succeed(requestId: number, message: string): void {
    if (!this.isCurrent(requestId)) return;
    this.pendingState.set(false);
    this.errorState.set('');
    this.fieldErrorsState.set({});
    this.notification.success(message);
  }

  fail(requestId: number, message: string, fieldErrors: FieldErrors = {}): void {
    if (!this.isCurrent(requestId)) return;
    this.pendingState.set(false);
    this.errorState.set(message);
    this.fieldErrorsState.set(fieldErrors);
  }

  clearFieldError(fieldName: string): void {
    const errors = this.fieldErrorsState();
    if (!(fieldName in errors)) return;
    this.fieldErrorsState.set(Object.fromEntries(
      Object.entries(errors).filter(([field]) => field !== fieldName),
    ));
  }

  clear(): void {
    this.requestId++;
    this.pendingState.set(false);
    this.errorState.set('');
    this.fieldErrorsState.set({});
  }

  private isCurrent(requestId: number): boolean {
    return requestId === this.requestId && this.pendingState();
  }
}

@Injectable({ providedIn: 'root' })
export class FormStateService {
  private readonly notification = inject(NotificationService);

  createState(): FormState {
    return new FormState(this.notification);
  }
}
