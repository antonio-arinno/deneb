import { Component, DestroyRef, ElementRef, inject, Injector, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { ClaimService } from '../data/claim.service';
import { FormStateService } from '@core/ui/form-state.service';
import { focusFormField } from '@shared/ui/focus-form-field';
import {
  ClaimClassificationOptions,
  ClaimFields,
  ClaimHandler,
  ContractStatus,
  CreateClaimRequest,
  InsuranceContract,
} from '../data/claim.models';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';

type ClaimDraft = ClaimFields & {
  contractId: number | null;
  statusId: number | null;
  externalNumber: string;
};

function emptyFields(): ClaimFields {
  return {
    insurerContact: null, handlerUserId: null, contributorUserIds: [], insuredName: null, insuredDetails: null,
    responsibleName: null, responsibleDetails: null, incidentDescription: null,
    damageDescription: null, entryDate: null, occurrenceDate: null, prescriptionDate: null,
    terminationDate: null, nextAdvanceDate: null, deadlineDate: null, reference: null,
    policyBranchId: null, incidentTypeId: null, incidentCauseId: null, guaranteeId: null, observations: null,
  };
}

const CLAIM_FORM_FIELDS = new Set([
  'contractId', 'externalNumber', 'insurerContact', 'handlerUserId', 'statusId',
  'insuredName', 'insuredDetails', 'incidentDescription', 'damageDescription',
  'entryDate', 'occurrenceDate', 'prescriptionDate', 'terminationDate',
  'nextAdvanceDate', 'deadlineDate', 'policyBranchId', 'incidentTypeId',
  'incidentCauseId', 'guaranteeId', 'reference', 'observations',
  'responsibleName', 'responsibleDetails',
]);

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, MatButtonModule, MatCardModule, MatTabsModule],
  templateUrl: './claim-form.component.html',
  styleUrl: './claim-form.component.scss',
})
export class ClaimFormComponent {
  private readonly api = inject(ClaimService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly createState = inject(FormStateService).createState();
  protected readonly contracts = signal<InsuranceContract[]>([]);
  protected readonly handlers = signal<ClaimHandler[]>([]);
  protected readonly statuses = signal<ContractStatus[]>([]);
  protected readonly dimensions = signal<ClaimClassificationOptions>({
    policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [],
  });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedTabIndex = signal(0);
  protected readonly draft: ClaimDraft = { ...emptyFields(), contractId: null, statusId: null, externalNumber: '' };

  constructor() {
    this.api.contracts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (contracts) => this.contracts.set(contracts),
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los contratos.')),
    });
    this.api.handlers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: handlers => this.handlers.set(handlers),
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los tramitadores.')),
    });
  }

  protected get selectedContract(): InsuranceContract | undefined {
    return this.contracts().find(contract => contract.id === this.draft.contractId);
  }

  protected selectContract(contractId: number | null): void {
    this.draft.contractId = contractId;
    this.draft.statusId = null;
    this.statuses.set([]);
    this.dimensions.set({ policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [] });
    this.draft.policyBranchId = null;
    this.draft.incidentTypeId = null;
    this.draft.incidentCauseId = null;
    this.draft.guaranteeId = null;
    if (contractId === null) return;
    this.api.statuses(contractId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (statuses) => {
        this.statuses.set(statuses);
        this.draft.statusId = statuses.find(status => status.initial)?.id ?? null;
      },
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los estados.')),
    });
    this.api.dimensions(contractId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: dimensions => this.dimensions.set(dimensions),
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar las dimensiones.')),
    });
  }

  protected submit(formValid: boolean, form?: NgForm): void {
    if (this.loading()) return;
    if (!formValid || this.draft.contractId === null) {
      form?.control.markAllAsTouched();
      const field = form && Object.keys(form.controls).find(name => form.controls[name].invalid);
      if (field) this.focusField(field);
      return;
    }
    if (this.draft.statusId === null) {
      this.error.set('No hay un estado inicial disponible para el contrato seleccionado.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const requestId = this.createState.start();
    const request: CreateClaimRequest = {
      ...this.nullableFields(),
      contractId: this.draft.contractId,
      statusId: this.draft.statusId,
      externalNumber: this.draft.externalNumber.trim(),
    };
    this.api.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: claim => {
        this.loading.set(false);
        this.createState.succeed(requestId, 'Expediente creado correctamente.');
        void this.router.navigate(['/claims', claim.id]);
      },
      error: (cause: unknown) => {
        const message = requestErrorMessage(cause, 'No se pudo crear el expediente.');
        const fieldErrors = Object.fromEntries(Object.entries(serverFieldErrors(cause))
          .filter(([field]) => CLAIM_FORM_FIELDS.has(field)));
        const isNumberConflict = cause instanceof HttpErrorResponse && cause.status === 409;
        if (isNumberConflict && !fieldErrors['externalNumber']) {
          fieldErrors['externalNumber'] = message;
        }
        const field = Object.keys(fieldErrors).find(name =>
          fieldErrors[name] && this.hasFormField(name));
        this.createState.fail(requestId, field ? '' : message, fieldErrors);
        if (field) this.focusField(field);
        this.loading.set(false);
      },
    });
  }

  protected fieldError(field: string): string | undefined {
    return this.createState.fieldErrors()[field];
  }

  protected clearFieldError(field: string): void {
    if (!this.loading()) this.createState.clearFieldError(field);
  }

  protected onTabChange(index: number): void {
    this.selectedTabIndex.set(index);
  }

  private focusField(field: string): void {
    this.selectedTabIndex.set(field === 'responsibleName' || field === 'responsibleDetails' ? 1 : 0);
    focusFormField(this.injector, this.elementRef.nativeElement, field);
  }

  private hasFormField(fieldName: string): boolean {
    if (fieldName === 'policyBranchId') return this.dimensions().policyBranches.length > 0;
    if (fieldName === 'incidentTypeId') return this.dimensions().incidentTypes.length > 0;
    if (fieldName === 'incidentCauseId') return this.dimensions().incidentCauses.length > 0;
    if (fieldName === 'guaranteeId') return this.dimensions().guarantees.length > 0;
    return CLAIM_FORM_FIELDS.has(fieldName);
  }

  private nullableFields(): ClaimFields {
    const text = (value: string | null): string | null => value?.trim() || null;
    return {
      insurerContact: text(this.draft.insurerContact),
      handlerUserId: this.draft.handlerUserId,
      contributorUserIds: this.draft.contributorUserIds,
      insuredName: text(this.draft.insuredName),
      insuredDetails: text(this.draft.insuredDetails),
      responsibleName: text(this.draft.responsibleName),
      responsibleDetails: text(this.draft.responsibleDetails),
      incidentDescription: text(this.draft.incidentDescription),
      damageDescription: text(this.draft.damageDescription),
      entryDate: this.draft.entryDate,
      occurrenceDate: this.draft.occurrenceDate,
      prescriptionDate: this.draft.prescriptionDate,
      terminationDate: this.draft.terminationDate,
      nextAdvanceDate: this.draft.nextAdvanceDate,
      deadlineDate: this.draft.deadlineDate,
      reference: text(this.draft.reference),
      policyBranchId: this.draft.policyBranchId,
      incidentTypeId: this.draft.incidentTypeId,
      incidentCauseId: this.draft.incidentCauseId,
      guaranteeId: this.draft.guaranteeId,
      observations: text(this.draft.observations),
    };
  }
}
