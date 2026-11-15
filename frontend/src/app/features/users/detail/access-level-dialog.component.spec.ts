import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import { AccessLevelDialogComponent } from './access-level-dialog.component';

describe('AccessLevelDialogComponent', () => {
  it('shows before/after levels and warns before granting administration; cancellation does not grant it', () => {
    const close = vi.fn();
    TestBed.configureTestingModule({ providers: [
      { provide: MAT_DIALOG_DATA, useValue: { username: 'prueba', accessLevel: 'USER' } },
      { provide: MatDialogRef, useValue: { close } },
    ] });
    const fixture = TestBed.createComponent(AccessLevelDialogComponent);
    fixture.detectChanges();
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button');
    expect(buttons[1].disabled).toBe(true);
    fixture.componentInstance.level.setValue('ADMIN');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('permisos de administración de su empresa');
    expect(buttons[1].disabled).toBe(false);
    buttons[0].click();
    expect(close).toHaveBeenLastCalledWith();
    buttons[1].click();
    expect(close).toHaveBeenLastCalledWith('ADMIN');
  });
});
