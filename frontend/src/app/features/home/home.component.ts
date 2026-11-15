import { Component, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { LAYOUT_SESSION } from '@core/auth/layout-session';

@Component({
  standalone: true,
  imports: [MatCardModule],
  template: `
    <mat-card class="page-card">
      <mat-card-header>
        <mat-card-title>Inicio</mat-card-title>
        <mat-card-subtitle>Tu espacio de trabajo</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        <p>Bienvenido, {{ session.displayName }}.</p>
        <p>Utiliza el menú de navegación para acceder a las opciones disponibles.
          Tu perfil sigue disponible en el menú de tu cuenta.</p>
      </mat-card-content>
    </mat-card>
  `,
})
export class HomeComponent {
  readonly session = inject(LAYOUT_SESSION);
}
