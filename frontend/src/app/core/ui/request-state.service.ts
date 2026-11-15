import { Injectable, signal } from '@angular/core';

export class RequestState {
  private readonly loadingState = signal(false);
  private readonly errorState = signal('');
  private requestId = 0;

  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  start(): number {
    this.requestId++;
    this.loadingState.set(true);
    this.errorState.set('');
    return this.requestId;
  }

  finish(requestId: number): void {
    if (this.isCurrent(requestId)) this.loadingState.set(false);
  }

  fail(requestId: number, message: string): void {
    if (!this.isCurrent(requestId)) return;
    this.loadingState.set(false);
    this.errorState.set(message);
  }

  clear(): void {
    this.requestId++;
    this.loadingState.set(false);
    this.errorState.set('');
  }

  isCurrent(requestId: number): boolean {
    return requestId === this.requestId;
  }
}

@Injectable({ providedIn: 'root' })
export class RequestStateService {
  createState(): RequestState {
    return new RequestState();
  }
}
