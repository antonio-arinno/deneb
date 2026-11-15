import { Component, inject, signal } from '@angular/core';
import { PageEvent, MatPaginatorModule } from '@angular/material/paginator';
import { UsersCardComponent } from '@features/users/ui/users-card/users-card.component';
import { UserService } from '@features/users/data/user.service';
import { UserPage } from '@features/users/data/user.models';
import { UserView } from '@shared/models/identity.models';
import { requestErrorMessage } from '@core/http/api-error-mapping';
import { RequestStateService } from '@core/ui/request-state.service';

@Component({
  standalone: true,
  imports: [MatPaginatorModule, UsersCardComponent],
  templateUrl: './user-list.component.html',
})
export class UserListComponent {
  private readonly api = inject(UserService);
  private readonly requests = inject(RequestStateService);
  protected readonly pageData = signal<UserPage | null>(null);
  protected readonly requestState = this.requests.createState();
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);

  constructor() { this.load(0, this.pageSize()); }

  protected changePage(event: PageEvent): void {
    this.load(event.pageIndex, event.pageSize);
  }

  protected load(page: number, size: number): void {
    this.pageIndex.set(page);
    this.pageSize.set(size);
    const requestId = this.requestState.start();
    this.api.users(page, size).subscribe({
      next: (result) => {
        if (!this.requestState.isCurrent(requestId)) return;
        this.pageData.set({ ...result, content: result.content.map((user): UserView => user) });
        this.requestState.finish(requestId);
      },
      error: (cause: unknown) => {
        this.requestState.fail(requestId,
          requestErrorMessage(cause, 'No se pudo cargar la lista de usuarios. Vuelve a intentarlo.'));
      },
    });
  }
}
