import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { describe, expect, it, vi } from 'vitest';
import { FormStateService } from '@core/ui/form-state.service';

describe('FormStateService', () => {
  it('keeps each form independent and only notifies for the current request', () => {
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
    expect(registration.error()).toBe('');
    expect(registration.pending()).toBe(false);
    expect(open).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith('Usuario no disponible.', 'Cerrar', {
      duration: 5000,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-error'],
    });

    const registrationRequest = registration.start();
    registration.succeed(registrationRequest, 'Registro completado.');
    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenLastCalledWith('Registro completado.', 'Cerrar', {
      duration: 3500,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });
  });
});
