import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttendanceHistoryComponent } from './attendance-history.component';

describe('AttendanceHistoryComponent', () => {
  afterEach(() => vi.useRealTimers());

  it('renders Madrid times and elapsed duration across the spring daylight-saving change', () => {
    const fixture = TestBed.createComponent(AttendanceHistoryComponent);
    fixture.componentRef.setInput('records', [{
      localDate: '2026-03-29',
      clockInAt: '2026-03-29T00:30:00Z',
      clockOutAt: '2026-03-29T01:30:00Z',
    }]);
    fixture.componentRef.setInput('totalElements', 1);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('29/03/2026');
    expect(text).toContain('01:30');
    expect(text).toContain('03:30');
    expect(text).toContain('1 h 00 min');
  });

  it('shows a subtle in-progress chip for an open shift dated today in Madrid', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-29T22:30:00Z'));
    const fixture = TestBed.createComponent(AttendanceHistoryComponent);
    fixture.componentRef.setInput('records', [{
      localDate: '2026-03-30',
      clockInAt: '2026-03-29T22:15:00Z',
      clockOutAt: null,
    }]);
    fixture.componentRef.setInput('totalElements', 1);
    fixture.detectChanges();

    const chip: HTMLElement = fixture.nativeElement.querySelector('mat-chip');
    expect(chip.textContent).toContain('En curso');
    expect(chip.classList.contains('attendance-chip--current')).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('h 00 min');
  });

  it('shows a warm muted chip for an open shift from a previous Madrid date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-29T22:30:00Z'));
    const fixture = TestBed.createComponent(AttendanceHistoryComponent);
    fixture.componentRef.setInput('records', [{
      localDate: '2026-03-29',
      clockInAt: '2026-03-29T07:30:00Z',
      clockOutAt: null,
    }]);
    fixture.componentRef.setInput('totalElements', 1);
    fixture.detectChanges();

    const chip: HTMLElement = fixture.nativeElement.querySelector('mat-chip');
    expect(chip.textContent).toContain('Sin salida registrada');
    expect(chip.classList.contains('attendance-chip--open-past')).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('h 00 min');
  });

  it('calculates elapsed duration by UTC even when the autumn clock repeats', () => {
    const fixture = TestBed.createComponent(AttendanceHistoryComponent);
    fixture.componentRef.setInput('records', [{
      localDate: '2026-10-25',
      clockInAt: '2026-10-25T00:30:00Z',
      clockOutAt: '2026-10-25T01:30:00Z',
    }]);
    fixture.componentRef.setInput('totalElements', 1);
    fixture.detectChanges();

    const row = fixture.nativeElement.querySelector('tr[mat-row]')?.textContent as string;
    expect(row.match(/02:30/g)).toHaveLength(2);
    expect(row).toContain('1 h 00 min');
  });

  it('renders empty and error states and emits retry', () => {
    const fixture = TestBed.createComponent(AttendanceHistoryComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent)
      .toContain('No hay fichajes');

    fixture.componentRef.setInput('error', 'No se pudo cargar el historial.');
    fixture.detectChanges();
    const retry = vi.fn();
    fixture.componentInstance.retry.subscribe(retry);
    fixture.nativeElement.querySelector('button').click();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
      .toContain('No se pudo cargar el historial.');
    expect(retry).toHaveBeenCalledOnce();
  });
});
