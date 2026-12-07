import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthSession } from '@core/auth/auth-session.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { RegistrationRequest } from '@shared/models/identity.models';
import { AuthCardComponent } from '@features/auth/ui/auth-card/auth-card.component';

@Component({
  standalone: true,
  imports: [AuthCardComponent],
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  protected readonly formState = inject(FormStateService).createState();

  protected submit(request: RegistrationRequest): void {
    if (this.formState.pending()) return;
    const requestId = this.formState.start();
    this.auth.register(request).subscribe({
      next: () => {
        this.formState.succeed(requestId, 'Registro completado. Ya puedes iniciar sesión.');
        void this.router.navigateByUrl('/home');
      },
      error: (cause: unknown) => {
        const fieldErrors = serverFieldErrors(cause);
        const hasVisibleFieldError = ['companyName', 'firstName', 'lastName', 'email', 'username', 'password']
          .some(field => fieldErrors[field]);
        this.formState.fail(requestId, hasVisibleFieldError ? ''
          : requestErrorMessage(cause, 'No se pudo completar el registro.'), fieldErrors);
      },
    });
  }
}
