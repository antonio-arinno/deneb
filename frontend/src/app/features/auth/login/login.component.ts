import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthSession } from '@core/auth/auth-session.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { LoginRequest } from '@shared/models/identity.models';
import { AuthCardComponent } from '@features/auth/ui/auth-card/auth-card.component';

@Component({
  standalone: true,
  imports: [AuthCardComponent],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly formState = inject(FormStateService).createState();
  protected readonly expired = signal(this.route.snapshot.queryParamMap.get('reason') === 'expired');

  protected submit(request: LoginRequest): void {
    if (this.formState.pending()) return;
    const requestId = this.formState.start();
    this.auth.login(request.username, request.password).subscribe({
      next: () => {
        this.formState.succeed(requestId, 'Sesión iniciada correctamente.');
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/home');
      },
      error: (cause: unknown) => {
        const fieldErrors = serverFieldErrors(cause);
        const hasVisibleFieldError = ['username', 'password'].some(field => fieldErrors[field]);
        this.formState.fail(requestId, hasVisibleFieldError ? ''
          : requestErrorMessage(cause, 'Usuario o contraseña incorrectos.'), fieldErrors);
      },
    });
  }
}
