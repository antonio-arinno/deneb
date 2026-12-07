import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PageEvent, MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTableModule } from '@angular/material/table';
import { FormsModule } from '@angular/forms';
import { ClaimService } from '../data/claim.service';
import {
  ClaimListItem,
  ClaimPage,
  ClaimStatusCategory,
  ContractClaimSummary,
  InsuranceContract,
} from '../data/claim.models';
import { requestErrorMessage } from '@core/http/api-error-mapping';

interface ContractClaimGroup extends ContractClaimSummary {
  claims: ClaimListItem[];
}

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, MatPaginatorModule, MatButtonModule, MatCardModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatExpansionModule, MatTableModule],
  templateUrl: './claim-list.component.html',
  styleUrl: './claim-list.component.scss',
})
export class ClaimListComponent {
  private readonly api = inject(ClaimService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly columns = ['number', 'insured', 'status', 'nextAdvance'];
  protected readonly trackClaim = (_index: number, claim: ClaimListItem): number => claim.id;
  protected readonly pageData = signal<ClaimPage | null>(null);
  protected readonly contractGroups = computed<ContractClaimGroup[]>(() => {
    const page = this.pageData();
    if (!page) return [];

    const claimsByContract = new Map<number, ClaimListItem[]>();
    for (const claim of page.content) {
      const group = claimsByContract.get(claim.contractId) ?? [];
      group.push(claim);
      claimsByContract.set(claim.contractId, group);
    }

    return page.contractSummaries.flatMap(summary => {
      const claims = claimsByContract.get(summary.contractId);
      return claims?.length ? [{ ...summary, claims }] : [];
    });
  });
  protected readonly contracts = signal<InsuranceContract[]>([]);
  protected readonly contractFilter = signal<number | null>(null);
  protected readonly categoryFilter = signal<ClaimStatusCategory[]>([]);
  protected readonly categories: Array<{ value: ClaimStatusCategory; label: string }> = [
    { value: 'GESTION', label: 'Gestión' },
    { value: 'RESPONSABILIDAD', label: 'Responsabilidad' },
    { value: 'PENDIENTE', label: 'Pendiente' },
    { value: 'JUDICIAL', label: 'Judicial' },
    { value: 'COBRO', label: 'Cobro' },
    { value: 'CERRADO', label: 'Cerrado' },
  ];
  protected readonly numberFilter = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.api.contracts(true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (contracts) => {
        this.contracts.set(contracts);
        const requestedContractId = Number(this.route.snapshot.queryParamMap.get('contractId'));
        if (Number.isSafeInteger(requestedContractId)
          && contracts.some(contract => contract.id === requestedContractId)) {
          this.contractFilter.set(requestedContractId);
        }
        this.load(0, this.pageSize());
      },
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los contratos.')),
    });
  }

  protected onContractChange(contractId: number | null): void {
    this.contractFilter.set(contractId);
    this.load(0, this.pageSize());
  }

  protected onCategoryChange(categories: ClaimStatusCategory[]): void {
    this.categoryFilter.set(categories);
    this.load(0, this.pageSize());
  }

  protected search(): void {
    this.load(0, this.pageSize());
  }

  protected changePage(event: PageEvent): void {
    this.load(event.pageIndex, event.pageSize);
  }

  protected openClaim(claim: ClaimListItem): void {
    if (!this.loading()) void this.router.navigate(['/claims', claim.id]);
  }

  protected load(page: number, size: number): void {
    this.pageIndex.set(page);
    this.pageSize.set(size);
    this.loading.set(true);
    this.error.set(null);
    this.api.cases(page, size, {
      contractId: this.contractFilter() ?? undefined,
      categories: this.categoryFilter(),
      number: this.numberFilter(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.pageData.set(result);
        this.loading.set(false);
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los expedientes.'));
        this.loading.set(false);
      },
    });
  }
}
