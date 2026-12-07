import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ContractService } from '../data/contract.service';
import { InsuranceContract } from '../data/contract.models';
import { requestErrorMessage } from '@core/http/api-error-mapping';

type ContractFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule, MatTableModule],
  templateUrl: './contract-list.component.html',
  styleUrl: './contract-list.component.scss',
})
export class ContractListComponent {
  private readonly api = inject(ContractService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  protected readonly contracts = signal<InsuranceContract[]>([]);
  protected readonly columns = ['code', 'name', 'responsible', 'status'];
  protected readonly trackContract = (_index: number, contract: InsuranceContract): number => contract.id;
  protected readonly filter = signal<ContractFilter>('ACTIVE');
  protected readonly visibleContracts = computed(() => this.contracts().filter(contract =>
    this.filter() === 'ALL' || (this.filter() === 'ACTIVE' ? contract.active : !contract.active)));
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.contracts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (contracts) => {
        this.contracts.set(contracts);
        this.loading.set(false);
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los contratos.'));
        this.loading.set(false);
      },
    });
  }

  protected setFilter(filter: ContractFilter): void {
    this.filter.set(filter);
  }

  protected openContract(contract: InsuranceContract): void {
    if (!this.loading()) void this.router.navigate(['/contracts', contract.id]);
  }
}
