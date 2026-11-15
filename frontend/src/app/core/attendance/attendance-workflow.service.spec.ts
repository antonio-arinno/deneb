import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttendanceWorkflow } from '@core/attendance/attendance-workflow.service';
import { NotificationService } from '@core/notifications/notification.service';
import { AttendanceDecision } from '@shared/ui/attendance-dialog/attendance-dialog.component';

describe('transparent attendance workflow', () => {
  let workflow: AttendanceWorkflow;
  let http: HttpTestingController;
  const open = vi.fn();
  const error = vi.fn();
  const day = {
    result: 'OPEN', workDate: '2026-11-07', clockInAt: '2026-11-07T07:00:00Z',
  };
  const closedDay = { ...day, result: 'CLOSED', clockOutAt: '2026-11-07T15:00:00Z' };

  function answer(decision: AttendanceDecision | undefined): void {
    open.mockReturnValueOnce({ afterClosed: () => of(decision), close: vi.fn() });
  }

  beforeEach(() => {
    open.mockReset();
    error.mockReset();
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: MatDialog, useValue: { open } },
      { provide: NotificationService, useValue: { error } },
    ] });
    workflow = TestBed.inject(AttendanceWorkflow);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('records access once without a dialog for an open day', () => {
    const done = vi.fn();
    workflow.enter().subscribe(done);
    const request = http.expectOne('/api/attendance/today/access');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(day);
    expect(workflow.currentDay()).toEqual(day);
    expect(done).toHaveBeenCalledWith(undefined);
    expect(open).not.toHaveBeenCalled();
  });

  it('reopens only after confirmation; preserving a closed day otherwise', () => {
    answer('cancel');
    workflow.enter().subscribe();
    http.expectOne('/api/attendance/today/access').flush(closedDay);
    http.expectNone('/api/attendance/today/reopen');
    expect(open.mock.calls[0][1].data.kind).toBe('reopen');
    expect(open.mock.calls[0][1].data.clockOutAt).toBe(closedDay.clockOutAt);
    expect(workflow.currentDay()).toEqual(closedDay);

    answer('confirm');
    workflow.enter().subscribe();
    http.expectOne('/api/attendance/today/access').flush(closedDay);
    const reopen = http.expectOne('/api/attendance/today/reopen');
    expect(reopen.request.method).toBe('POST');
    expect(reopen.request.body).toBeNull();
    reopen.flush({ ...day, result: 'REOPENED' });
    expect(workflow.currentDay()?.clockOutAt).toBeUndefined();
  });

  it.each([
    ['cancel', false],
    ['leave', true],
  ] as const)('handles %s without writing a clock-out', (decision, expected) => {
    answer(decision);
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    const status = http.expectOne('/api/attendance/today');
    expect(status.request.method).toBe('GET');
    status.flush(day);
    expect(leave).toHaveBeenCalledWith(expected);
    http.expectNone('/api/attendance/today/access');
    http.expectNone('/api/attendance/today/clock-out');
  });

  it('records a confirmed exit before allowing local sign-out', () => {
    answer('confirm');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush(day);
    expect(leave).not.toHaveBeenCalled();
    const finish = http.expectOne('/api/attendance/today/clock-out');
    expect(finish.request.method).toBe('POST');
    finish.flush({ ...closedDay, result: 'RECORDED' });
    expect(leave).toHaveBeenCalledWith(true);
  });

  it('only informs when another terminal already closed the day', () => {
    answer('leave');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush(closedDay);
    expect(open.mock.calls[0][1].data.kind).toBe('recorded');
    expect(open.mock.calls[0][1].data.clockOutAt).toBe(closedDay.clockOutAt);
    http.expectNone('/api/attendance/today/clock-out');
    expect(leave).toHaveBeenCalledWith(true);
  });

  it('handles a concurrent closure after showing the confirmation', () => {
    answer('confirm');
    answer('leave');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush(day);
    http.expectOne('/api/attendance/today/clock-out').flush({ ...closedDay, result: 'ALREADY_RECORDED' });
    expect(open.mock.calls[1][1].data.kind).toBe('recorded');
    expect(open.mock.calls[1][1].data.clockOutAt).toBe(closedDay.clockOutAt);
    expect(leave).toHaveBeenCalledWith(true);
  });

  it('does not invent an entry when signing out on a day without attendance', () => {
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush(null, { status: 204, statusText: 'No Content' });
    expect(leave).toHaveBeenCalledWith(true);
    expect(open).not.toHaveBeenCalled();
    http.expectNone('/api/attendance/today/access');
  });

  it('reports connection failures and retains the session when cancelled', () => {
    answer('cancel');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').error(new ProgressEvent('error'));
    expect(error).toHaveBeenCalled();
    expect(open.mock.calls[0][1].data.kind).toBe('error');
    expect(leave).toHaveBeenCalledWith(false);
  });

  it('lets the user retry an ambiguous finish without overwriting a recorded exit', () => {
    answer('confirm');
    answer('retry');
    answer('leave');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush(day);
    http.expectOne('/api/attendance/today/clock-out').error(new ProgressEvent('error'));
    expect(leave).not.toHaveBeenCalled();
    http.expectOne('/api/attendance/today').flush(closedDay);
    expect(open.mock.calls[2][1].data.kind).toBe('recorded');
    expect(leave).toHaveBeenCalledWith(true);
  });

  it('allows explicitly leaving after a failure without writing another exit', () => {
    answer('leave');
    const leave = vi.fn();
    workflow.signOut().subscribe(leave);
    http.expectOne('/api/attendance/today').flush({}, { status: 500, statusText: 'Server Error' });
    expect(leave).toHaveBeenCalledWith(true);
    http.expectNone('/api/attendance/today/clock-out');
  });

  it('propagates access and authentication errors without presenting a misleading success', () => {
    const failed = vi.fn();
    workflow.enter().subscribe({ error: failed });
    http.expectOne('/api/attendance/today/access').error(new ProgressEvent('error'));
    expect(failed).toHaveBeenCalled();
    workflow.signOut().subscribe({ error: failed });
    http.expectOne('/api/attendance/today').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(failed.mock.calls[1][0]).toBeInstanceOf(HttpErrorResponse);
    expect(open).not.toHaveBeenCalled();
  });
});
