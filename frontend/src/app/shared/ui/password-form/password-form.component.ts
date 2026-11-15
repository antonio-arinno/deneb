import { Component, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { FormValidationService } from '@core/ui/form-validation.service';
import { PasswordChangeRequest } from '@shared/models/identity.models';
import { bcryptByteLimit } from '@shared/validators/password.validators';

@Component({
  selector: 'app-password-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './password-form.component.html',
})
export class PasswordFormComponent {
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly changed = output<PasswordChangeRequest>();
  protected readonly validation = inject(FormValidationService);
  readonly form = inject(FormBuilder).nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(12), bcryptByteLimit]],
  });

  submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.changed.emit(this.form.getRawValue());
  }

  reset(): void { this.form.reset(); }

  protected errorMessage(field: keyof typeof this.form.controls): string | null {
    return this.validation.getErrorMessage(this.form.controls[field], this.fieldErrors()[field]);
  }
}
