import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { AttendanceDay } from '@core/attendance/attendance.service';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AttendanceWorkflow } from '@core/attendance/attendance-workflow.service';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { NotificationService } from '@core/notifications/notification.service';
import { PrivateLayoutComponent } from './private-layout.component';

describe('private layout attendance integration', () => {
  const enter = vi.fn();
  const signOut = vi.fn();
  const clear = vi.fn();
  const error = vi.fn();
  const currentDay = signal<AttendanceDay | null>(null);
  let viewport: Subject<{ matches: boolean }>;

  beforeEach(() => {
    enter.mockReset().mockReturnValue(of(undefined));
    signOut.mockReset().mockReturnValue(of(false));
    clear.mockReset();
    error.mockReset();
    currentDay.set(null);
    viewport = new Subject();
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: AttendanceWorkflow, useValue: { enter, signOut, currentDay } },
      { provide: BreakpointObserver, useValue: { observe: () => viewport } },
      { provide: LAYOUT_SESSION, useValue: { displayName: 'Test User', administrator: false, clear } },
      { provide: NotificationService, useValue: { error } },
    ] });
  });

  it('shows the entry beside the account on desktop and in its menu on mobile', async () => {
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    currentDay.set({ result: 'OPEN', workDate: '2026-11-07', clockInAt: '2026-11-07T07:15:00Z' });
    viewport.next({ matches: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.entry-time')?.textContent).toContain('Entrada · 08:15');
    viewport.next({ matches: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.entry-time')).toBeNull();
    const account: HTMLButtonElement = fixture.nativeElement.querySelector('.account-pill');
    account.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('.account-entry-time')?.textContent).toContain('Entrada · 08:15 (Madrid)');
  });

  it('registers access when the authenticated layout is created, not on child navigation', () => {
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.detectChanges();
    expect(enter).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it('offers Inicio in the sidenav and keeps Mi perfil exclusively in the account menu', async () => {
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.detectChanges();
    const navigation: HTMLElement = fixture.nativeElement.querySelector('nav');
    expect(navigation.textContent).toContain('Inicio');
    expect(navigation.textContent).not.toContain('Mi perfil');
    expect(navigation.querySelector('a')?.getAttribute('href')).toBe('/home');
    const account: HTMLButtonElement = fixture.nativeElement.querySelector('.account-pill');
    account.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('a[role="menuitem"]')?.getAttribute('href')).toBe('/profile');
    expect(document.querySelector('a[role="menuitem"]')?.textContent).toContain('Mi perfil');
  });

  it('retains local credentials on cancellation and clears only after confirmed processing', () => {
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentInstance.signOut();
    expect(clear).not.toHaveBeenCalled();
    const result = new Subject<boolean>();
    signOut.mockReturnValue(result);
    fixture.componentInstance.signOut();
    fixture.componentInstance.signOut();
    expect(signOut).toHaveBeenCalledTimes(2);
    expect(clear).not.toHaveBeenCalled();
    result.next(true);
    result.complete();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/auth/login');
  });

  it('shows a recoverable entry error and retries only when requested', () => {
    enter.mockReturnValueOnce(throwError(() => new Error('Entry unavailable')));
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.detectChanges();
    expect(error).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Reintentar registro de entrada');
    fixture.componentInstance.registerAccess();
    fixture.detectChanges();
    expect(enter).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.attendanceError()).toBeNull();
  });

  it('does not generate an exit when the layout is abruptly destroyed', () => {
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.destroy();
    expect(signOut).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });
});
