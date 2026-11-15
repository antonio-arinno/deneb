import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import { AttendanceDialogComponent } from './attendance-dialog.component';

describe('attendance confirmation dialog', () => {
  it.each(['reopen', 'recorded'])('shows the server exit time in the %s dialog', (kind) => {
    TestBed.configureTestingModule({ providers: [
      { provide: MAT_DIALOG_DATA, useValue: { kind, clockOutAt: '2026-11-07T15:30:00Z' } },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
    ] });
    const fixture = TestBed.createComponent(AttendanceDialogComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Salida registrada a las 16:30 (Madrid)');
  });

  it('offers three distinct exit decisions and returns the selected value', () => {
    const close = vi.fn();
    TestBed.configureTestingModule({ providers: [
      { provide: MAT_DIALOG_DATA, useValue: { kind: 'finish' } },
      { provide: MatDialogRef, useValue: { close } },
    ] });
    const fixture = TestBed.createComponent(AttendanceDialogComponent);
    fixture.detectChanges();
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons.map(button => button.textContent?.trim())).toEqual([
      'Cancelar', 'Cerrar sesión sin registrar salida', 'Finalizar jornada y cerrar sesión',
    ]);
    buttons[0].click();
    buttons[1].click();
    buttons[2].click();
    expect(close.mock.calls.map(call => call[0])).toEqual(['cancel', 'leave', 'confirm']);
  });
});
