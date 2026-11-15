import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AccessLevel, ACCESS_LEVEL_LABELS, ACCESS_LEVEL_DESCRIPTIONS } from '@shared/models/access-level';
import { UserView } from '@shared/models/identity.models';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Cambiar nivel de acceso</h2>
    <mat-dialog-content>
      <p>Usuario: <strong>{{ user.username }}</strong></p>
      <p>Nivel actual: <strong>{{ labels[user.accessLevel] }}</strong></p>
      <mat-form-field appearance="outline">
        <mat-label>Nuevo nivel de acceso</mat-label>
        <mat-select [formControl]="level">
          <mat-option value="USER">Usuario</mat-option>
          <mat-option value="ADMIN">Administrador</mat-option>
        </mat-select>
      </mat-form-field>
      <p>{{ descriptions[level.value] }}</p>
      @if (level.value === 'ADMIN') {
        <p>Al confirmar, esta cuenta tendrá permisos de administración de su empresa.</p>
      } @else {
        <p>Al confirmar, esta cuenta perderá los permisos de administración, también en sus sesiones abiertas.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button type="button" (click)="dialog.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="level.value === user.accessLevel"
          (click)="dialog.close(level.value)">Confirmar cambio</button>
    </mat-dialog-actions>
  `,
  styles: [`mat-dialog-actions button { border-radius: 999px; }`],
})
export class AccessLevelDialogComponent {
  readonly user = inject<UserView>(MAT_DIALOG_DATA);
  readonly dialog = inject(MatDialogRef<AccessLevelDialogComponent, AccessLevel>);
  readonly level = new FormControl<AccessLevel>(this.user.accessLevel, { nonNullable: true });
  readonly labels = ACCESS_LEVEL_LABELS;
  readonly descriptions = ACCESS_LEVEL_DESCRIPTIONS;
}
