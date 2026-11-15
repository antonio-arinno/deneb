import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { APP_BRAND } from '@core/config/brand';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule],
  template: `
    <mat-card class="welcome-card">
      <mat-card-header>
        <mat-card-title>Bienvenido a {{ brand.name }}</mat-card-title>
        <mat-card-subtitle>Accede a tu espacio de trabajo</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        <p>Inicia sesión para entrar en tu organización y continuar tu jornada.</p>
      </mat-card-content>
      <mat-card-actions>
        <a mat-flat-button routerLink="/auth/login">Iniciar sesión</a>
      </mat-card-actions>
    </mat-card>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .welcome-card { max-width: 460px; margin: 32px auto; padding: 24px 16px;
      border-radius: 16px; box-shadow: 0 12px 30px rgb(15 23 42 / 10%); }
    mat-card-header, mat-card-actions { justify-content: center; text-align: center; }
    mat-card-content { padding-top: 20px; text-align: center; color: var(--app-muted); }
    mat-card-actions a { border-radius: 999px; }
  `,
})
export class WelcomeComponent {
  readonly brand = APP_BRAND;
}
