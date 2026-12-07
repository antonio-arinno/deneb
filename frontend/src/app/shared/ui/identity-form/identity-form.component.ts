import { Component, ElementRef, effect, inject, Injector, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { AccessLevel, ACCESS_LEVEL_DESCRIPTIONS } from '@shared/models/access-level';
import { FormValidationService } from '@core/ui/form-validation.service';
import { IdentityRequest, UserView } from '@shared/models/identity.models';
import { bcryptByteLimit } from '@shared/validators/password.validators';
import { focusFormField } from '@shared/ui/focus-form-field';

@Component({
  selector: 'app-identity-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatSelectModule],
  templateUrl: './identity-form.component.html',
})
export class IdentityFormComponent {
  readonly user = input<UserView | null>(null);
  readonly creating = input(false);
  readonly allowAccessLevel = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly saved = output<IdentityRequest>();
  protected readonly validation = inject(FormValidationService);
  protected readonly levelDescriptions = ACCESS_LEVEL_DESCRIPTIONS;
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,50}$/)]],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.maxLength(72)]],
    accessLevel: ['USER' as AccessLevel, Validators.required],
  });

  constructor() {
    effect(() => {
      const user = this.user();
      if (user) this.form.patchValue({
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
      });
    });
    effect(() => {
      const password = this.form.controls.password;
      password.setValidators(this.creating()
        ? [Validators.required, Validators.minLength(12), bcryptByteLimit] : []);
      password.updateValueAndValidity({ emitEvent: false });
    });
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
    const { username, firstName, lastName, email, password, accessLevel } = this.form.getRawValue();
    this.saved.emit(this.creating()
      ? { username, firstName, lastName, email, password,
          ...(this.allowAccessLevel() ? { accessLevel } : {}) }
      : { firstName, lastName, email });
  }

  protected errorMessage(field: keyof typeof this.form.controls): string | null {
    return this.validation.getErrorMessage(this.form.controls[field], this.fieldErrors()[field]);
  }
}
