import { Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';

@Injectable({ providedIn: 'root' })
export class FormValidationService {
  getErrorMessage(control: AbstractControl | null, serverError = ''): string | null {
    if (serverError) return serverError;
    if (!control || !(control.touched || control.dirty) || !control.errors) return null;

    const errors = control.errors;
    if (errors['required']) return 'Este campo es obligatorio.';
    if (errors['email']) return 'Introduce un email válido.';
    if (errors['minlength']) return `Debe tener al menos ${errors['minlength'].requiredLength} caracteres.`;
    if (errors['maxlength']) return `No puede superar ${errors['maxlength'].requiredLength} caracteres.`;
    if (errors['pattern']) return 'El formato no es válido.';
    if (errors['passwordBytes']) return 'La contraseña no puede superar 72 bytes UTF-8.';
    return 'El valor no es válido.';
  }
}
