import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { describe, expect, it, vi } from 'vitest';
import { FormStateService } from '@core/ui/form-state.service';

describe('FormStateService', () => {
  it('keeps errors local and only notifies for successful current requests', () => {
    const open = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: MatSnackBar, useValue: { open } }],
    });
    const service = TestBed.inject(FormStateService);
    const login = service.createState();
    const registration = service.createState();

    const obsolete = login.start();
    const current = login.start();
    login.fail(obsolete, 'obsolete');
    expect(login.pending()).toBe(true);
    expect(open).not.toHaveBeenCalled();

    login.fail(current, 'Usuario no disponible.', { username: 'Ya existe.' });
    expect(login.error()).toBe('Usuario no disponible.');
    expect(login.fieldErrors()).toEqual({ username: 'Ya existe.' });
    login.clearFieldError('username');
    expect(login.fieldErrors()).toEqual({});
    expect(login.error()).toBe('Usuario no disponible.');
    expect(registration.error()).toBe('');
    expect(registration.pending()).toBe(false);
    expect(open).not.toHaveBeenCalled();

    const registrationRequest = registration.start();
    registration.succeed(registrationRequest, 'Registro completado.');
    expect(open).toHaveBeenCalledOnce();
    expect(open).toHaveBeenLastCalledWith('Registro completado.', 'Cerrar', {
      duration: 3500,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });
  });
});
