import { Component, input, output, ViewChild } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatButtonModule } from '@angular/material/button';
import { IdentityFormComponent } from '@shared/ui/identity-form/identity-form.component';
import { PasswordFormComponent } from '@shared/ui/password-form/password-form.component';
import { IdentityRequest, PasswordChangeRequest, UserView } from '@shared/models/identity.models';
import { ACCESS_LEVEL_LABELS } from '@shared/models/access-level';

@Component({
  selector: 'app-user-card',
  standalone: true,
  imports: [MatCardModule, MatProgressBarModule, MatButtonModule, IdentityFormComponent, PasswordFormComponent],
  templateUrl: './user-card.component.html',
  styleUrl: './user-card.component.scss',
})
export class UserCardComponent {
  protected readonly levelLabels = ACCESS_LEVEL_LABELS;
  @ViewChild(PasswordFormComponent) private passwordForm?: PasswordFormComponent;
  readonly user = input<UserView | null>(null);
  readonly creating = input(false);
  readonly ownProfile = input(false);
  readonly loading = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly passwordPending = input(false);
  readonly passwordError = input('');
  readonly passwordFieldErrors = input<Readonly<Record<string, string>>>({});
  readonly identitySaved = output<IdentityRequest>();
  readonly passwordChanged = output<PasswordChangeRequest>();
  readonly retry = output<void>();

  resetPasswordForm(): void { this.passwordForm?.reset(); }
}
