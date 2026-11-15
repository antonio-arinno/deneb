import { Component, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { UserView } from '@shared/models/identity.models';
import { SpanishPaginatorIntl } from '@shared/i18n/paginator-intl';
import { ACCESS_LEVEL_LABELS } from '@shared/models/access-level';

@Component({
  selector: 'app-users-card',
  standalone: true,
  imports: [RouterLink, MatCardModule, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './users-card.component.html',
  styleUrl: './users-card.component.scss',
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
})
export class UsersCardComponent {
  readonly users = input<UserView[]>([]);
  readonly totalElements = input(0);
  readonly pageIndex = input(0);
  readonly pageSize = input(20);
  readonly loading = input(false);
  readonly error = input('');
  readonly administrator = input(false);
  readonly pageChanged = output<PageEvent>();
  readonly retry = output<void>();
  private readonly router = inject(Router);
  readonly columns = ['username', 'name', 'email', 'accessLevel'];
  protected readonly levelLabels = ACCESS_LEVEL_LABELS;
  protected accessLabel(user: UserView): string { return this.levelLabels[user.accessLevel]; }
  readonly trackUser = (_index: number, user: UserView): number => user.id;
  openUser(user: UserView): void {
    if (!this.loading()) void this.router.navigate(['/users', user.id]);
  }
}
