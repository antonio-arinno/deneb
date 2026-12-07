import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { UserService } from '@features/users/data/user.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { IdentityRequest } from '@shared/models/identity.models';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';

@Component({
  standalone: true,
  imports: [UserCardComponent, RouterLink, MatButtonModule],
  templateUrl: './user-form.component.html',
})
export class UserFormComponent {
  private readonly api = inject(UserService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly formState = inject(FormStateService).createState();

  protected submit(request: IdentityRequest): void {
    if (this.formState.pending() || !request.username || !request.password) return;
    const requestId = this.formState.start();
    this.api.createUser({
      username: request.username,
      email: request.email,
      password: request.password,
      firstName: request.firstName,
      lastName: request.lastName,
      accessLevel: request.accessLevel ?? 'USER',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.formState.succeed(requestId, 'Usuario creado correctamente.');
        void this.router.navigate(['/users', user.id]);
      },
      error: (cause: unknown) => {
        const fieldErrors = serverFieldErrors(cause);
        const hasVisibleFieldError = ['username', 'firstName', 'lastName', 'email', 'password', 'accessLevel']
          .some(field => fieldErrors[field]);
        this.formState.fail(requestId, hasVisibleFieldError ? ''
          : requestErrorMessage(cause, 'No se pudo crear el usuario.'), fieldErrors);
      },
    });
  }
}
