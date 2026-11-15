import { FormControl, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { FormValidationService } from '@core/ui/form-validation.service';

describe('FormValidationService', () => {
  it('returns messages only after interaction and prefers server field errors', () => {
    const validation = new FormValidationService();
    const control = new FormControl('', Validators.required);
    expect(validation.getErrorMessage(control)).toBeNull();
    control.markAsTouched();
    expect(validation.getErrorMessage(control)).toBe('Este campo es obligatorio.');
    expect(validation.getErrorMessage(control, 'Este usuario ya existe.')).toBe('Este usuario ya existe.');
  });
});
