import { Component, ElementRef, effect, inject, Injector, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { FormValidationService } from '@core/ui/form-validation.service';
import { PasswordChangeRequest } from '@shared/models/identity.models';
import { bcryptByteLimit } from '@shared/validators/password.validators';
import { focusFormField } from '@shared/ui/focus-form-field';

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
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  readonly form = inject(FormBuilder).nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(12), bcryptByteLimit]],
  });

  constructor() {
    effect(() => {
      const errors = this.fieldErrors();
      for (const [name, control] of Object.entries(this.form.controls)) {
        if (errors[name] && !control.hasError('server')) {
          control.setErrors({ ...control.errors, server: true }, { emitEvent: false });
        } else if (!errors[name] && control.hasError('server')) {
          const nextErrors = { ...control.errors };
          delete nextErrors['server'];
          control.setErrors(Object.keys(nextErrors).length ? nextErrors : null, { emitEvent: false });
        }
      }
      const field = Object.keys(errors).find(name => errors[name]);
      if (field) focusFormField(this.injector, this.elementRef.nativeElement, field);
    });
  }

  submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const field = Object.entries(this.form.controls).find(([, control]) => control.invalid)?.[0];
      if (field) focusFormField(this.injector, this.elementRef.nativeElement, field);
      return;
    }
    this.changed.emit(this.form.getRawValue());
  }

  reset(): void { this.form.reset(); }

  protected errorMessage(field: keyof typeof this.form.controls): string | null {
    return this.validation.getErrorMessage(this.form.controls[field], this.fieldErrors()[field]);
  }
}
