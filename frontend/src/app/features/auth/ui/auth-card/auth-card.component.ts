import { Component, ElementRef, effect, inject, Injector, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { APP_BRAND } from '@core/config/brand';
import { FormValidationService } from '@core/ui/form-validation.service';
import { LoginRequest, RegistrationRequest } from '@shared/models/identity.models';
import { bcryptByteLimit } from '@shared/validators/password.validators';
import { focusFormField } from '@shared/ui/focus-form-field';

@Component({
  selector: 'app-auth-card',
  standalone: true,
  imports: [ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './auth-card.component.html',
  styleUrl: './auth-card.component.scss',
})
export class AuthCardComponent {
  readonly brand = APP_BRAND;
  readonly registration = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly loginRequested = output<LoginRequest>();
  readonly registrationRequested = output<RegistrationRequest>();
  protected readonly validation = inject(FormValidationService);
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly passwordVisibleState = signal(false);
  readonly passwordVisible = this.passwordVisibleState.asReadonly();
  readonly form = inject(FormBuilder).nonNullable.group({
    companyName: ['', [Validators.maxLength(160)]],
    firstName: ['', [Validators.maxLength(80)]],
    lastName: ['', [Validators.maxLength(80)]],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    username: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,50}$/)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  constructor() {
    effect(() => {
      for (const control of [this.form.controls.companyName, this.form.controls.firstName,
        this.form.controls.lastName, this.form.controls.email]) {
        if (this.registration()) control.addValidators(Validators.required);
        else control.removeValidators(Validators.required);
        control.updateValueAndValidity({ emitEvent: false });
      }
      this.form.controls.password.setValidators(this.registration()
        ? [Validators.required, Validators.minLength(12), bcryptByteLimit] : [Validators.required]);
      this.form.controls.password.updateValueAndValidity({ emitEvent: false });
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

  togglePassword(): void { this.passwordVisibleState.update((visible) => !visible); }
  protected errorMessage(field: string): string | null {
    const control = this.form.controls[field as keyof typeof this.form.controls];
    return this.validation.getErrorMessage(control, this.fieldErrors()[field]);
  }

  submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const field = Object.entries(this.form.controls).find(([, control]) => control.invalid)?.[0];
      if (field) focusFormField(this.injector, this.elementRef.nativeElement, field);
      return;
    }
    const value = this.form.getRawValue();
    if (this.registration()) this.registrationRequested.emit({
      companyName: value.companyName,
      username: value.username,
      email: value.email,
      firstName: value.firstName,
      lastName: value.lastName,
      password: value.password,
    });
    else this.loginRequested.emit({ username: value.username, password: value.password });
  }
}
