import { Component, DestroyRef, ElementRef, computed, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import {
  ClaimCase,
  ClaimClassificationOptions,
  ClaimContributor,
  ClaimFields,
  ClaimHandler,
  ContractStatus,
} from '../data/claim.models';
import { ClaimService } from '../data/claim.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { FormStateService } from '@core/ui/form-state.service';
import { focusFormField } from '@shared/ui/focus-form-field';

function blankFields(): ClaimFields {
  return {
    insurerContact: null, handlerUserId: null, contributorUserIds: [], insuredName: null, insuredDetails: null,
    responsibleName: null, responsibleDetails: null, incidentDescription: null,
    damageDescription: null, entryDate: null, occurrenceDate: null, prescriptionDate: null,
    terminationDate: null, nextAdvanceDate: null, deadlineDate: null, reference: null,
    policyBranchId: null, incidentTypeId: null, incidentCauseId: null, guaranteeId: null, observations: null,
  };
}

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, MatButtonModule, MatCardModule, MatTabsModule],
  templateUrl: './claim-detail.component.html',
  styleUrl: './claim-detail.component.scss',
})
export class ClaimDetailComponent {
  private readonly api = inject(ClaimService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly mutationState = inject(FormStateService).createState();
  protected readonly claim = signal<ClaimCase | null>(null);
  protected readonly statuses = signal<ContractStatus[]>([]);
  protected readonly dimensions = signal<ClaimClassificationOptions>({
    policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [],
  });
  protected readonly handlers = signal<ClaimHandler[]>([]);
  protected readonly contributorUserIds = signal<number[]>([]);
  protected readonly availableUsers = computed(() => this.handlers()
    .filter(user => !this.contributorUserIds().includes(user.id)));
  protected readonly contributors = computed(() => {
    const users = new Map<number, ClaimContributor>();
    for (const user of this.handlers()) users.set(user.id, { ...user, active: true });
    for (const user of this.claim()?.contributors ?? []) users.set(user.id, user);
    return this.contributorUserIds().flatMap(id => {
      const user = users.get(id);
      return user ? [user] : [];
    });
  });
  protected readonly evolutiveEntries = computed(() => this.claim()?.timeline
    .filter(entry => entry.kind === 'NOTE' || entry.kind === 'STATUS_CHANGE') ?? []);
  protected readonly agendaEntries = computed(() => this.claim()?.timeline
    .filter(entry => entry.kind === 'AGENDA') ?? []);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedTabIndex = signal(0);
  protected draft: ClaimFields = blankFields();
  protected selectedStatusId: number | null = null;
  protected noteText = '';
  protected agendaDate = '';
  protected agendaCode = '';
  protected agendaText = '';
  private readonly caseId: number;

  constructor() {
    this.caseId = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(this.caseId) || this.caseId < 1) {
      this.error.set('El expediente solicitado no es válido.');
      return;
    }
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.claim(this.caseId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim) => {
        this.claim.set(claim);
        this.selectedStatusId = claim.statusId;
        this.contributorUserIds.set(claim.contributors.map(user => user.id));
        this.draft = this.fieldsFrom(claim);
        this.api.statuses(claim.contractId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: statuses => {
            this.statuses.set(statuses);
            this.loading.set(false);
          },
          error: (cause: unknown) => {
            this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los estados del contrato.'));
            this.loading.set(false);
          },
        });
        this.api.dimensions(claim.contractId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: dimensions => this.dimensions.set(dimensions),
          error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar las dimensiones.')),
        });
        this.api.handlers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: handlers => this.handlers.set(handlers),
          error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los tramitadores.')),
        });
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudo cargar el expediente.'));
        this.loading.set(false);
      },
    });
  }

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const requestId = this.mutationState.start();
    this.api.update(this.caseId, this.cleanFields()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: claim => {
        this.claim.set(claim);
        this.contributorUserIds.set(claim.contributors.map(user => user.id));
        this.draft = this.fieldsFrom(claim);
        this.mutationState.succeed(requestId, 'Datos del expediente guardados.');
        this.saving.set(false);
      },
      error: (cause: unknown) => {
        const message = requestErrorMessage(cause, 'No se pudieron guardar los datos.');
        const fieldErrors = serverFieldErrors(cause);
        const fieldsWithErrors = Object.keys(fieldErrors).filter(field => fieldErrors[field]);
        const focusedField = fieldsWithErrors.find(field => this.hasFormField(field));
        const allErrorsHaveVisibleFields = fieldsWithErrors.every(field => this.hasFormField(field));
        this.mutationState.fail(requestId, focusedField && allErrorsHaveVisibleFields ? '' : message, fieldErrors);
        this.error.set(focusedField && allErrorsHaveVisibleFields ? null : message);
        if (focusedField) this.focusField(focusedField);
        this.saving.set(false);
      },
    });
  }

  protected changeStatus(): void {
    if (this.selectedStatusId === null || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const requestId = this.mutationState.start();
    this.api.changeStatus(this.caseId, this.selectedStatusId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: claim => {
        this.claim.set(claim);
        this.mutationState.succeed(requestId, 'Estado actualizado.');
        this.saving.set(false);
      },
      error: (cause: unknown) => {
        this.mutationState.clear();
        this.error.set(requestErrorMessage(cause, 'No se pudo cambiar el estado.'));
        this.saving.set(false);
      },
    });
  }

  protected addNote(): void {
    const text = this.noteText.trim();
    if (!text || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const requestId = this.mutationState.start();
    this.api.addNote(this.caseId, text).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.noteText = '';
        this.mutationState.succeed(requestId, 'Nota añadida al evolutivo.');
        this.saving.set(false);
        this.refreshTimeline();
      },
      error: (cause: unknown) => {
        this.mutationState.clear();
        this.error.set(requestErrorMessage(cause, 'No se pudo añadir la nota.'));
        this.saving.set(false);
      },
    });
  }

  protected addAgenda(): void {
    const text = this.agendaText.trim();
    if (!this.agendaDate || !text || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const requestId = this.mutationState.start();
    this.api.addAgenda(this.caseId, {
      scheduledDate: this.agendaDate,
      code: this.agendaCode.trim() || null,
      text,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.agendaText = '';
        this.agendaCode = '';
        this.agendaDate = '';
        this.mutationState.succeed(requestId, 'Acción programada.');
        this.saving.set(false);
        this.refreshTimeline();
      },
      error: (cause: unknown) => {
        this.mutationState.clear();
        this.error.set(requestErrorMessage(cause, 'No se pudo programar la acción.'));
        this.saving.set(false);
      },
    });
  }

  protected retry(): void {
    this.load();
  }

  protected fieldError(field: string): string | undefined {
    return this.mutationState.fieldErrors()[field];
  }

  protected clearFieldError(field: string): void {
    this.mutationState.clearFieldError(field);
  }

  protected addContributor(userId: number): void {
    if (this.saving() || this.contributorUserIds().includes(userId)) return;
    this.contributorUserIds.update(ids => [...ids, userId]);
  }

  protected removeContributor(userId: number): void {
    const ids = this.contributorUserIds();
    if (this.saving() || ids.length <= 1 || !ids.includes(userId)) return;
    this.contributorUserIds.set(ids.filter(id => id !== userId));
  }

  protected currentHandlerIsInactive(): boolean {
    const handlerUserId = this.claim()?.handlerUserId;
    return handlerUserId !== null && handlerUserId !== undefined
      && !this.handlers().some(handler => handler.id === handlerUserId);
  }

  private fieldsFrom(claim: ClaimCase): ClaimFields {
    return {
      insurerContact: claim.insurerContact, handlerUserId: claim.handlerUserId,
      contributorUserIds: claim.contributors.map(user => user.id),
      insuredName: claim.insuredName, insuredDetails: claim.insuredDetails,
      responsibleName: claim.responsibleName, responsibleDetails: claim.responsibleDetails,
      incidentDescription: claim.incidentDescription, damageDescription: claim.damageDescription,
      entryDate: claim.entryDate, occurrenceDate: claim.occurrenceDate,
      prescriptionDate: claim.prescriptionDate, terminationDate: claim.terminationDate,
      nextAdvanceDate: claim.nextAdvanceDate, deadlineDate: claim.deadlineDate,
      reference: claim.reference, policyBranchId: claim.policyBranchId,
      incidentTypeId: claim.incidentTypeId, incidentCauseId: claim.incidentCauseId,
      guaranteeId: claim.guaranteeId, observations: claim.observations,
    };
  }

  private cleanFields(): ClaimFields {
    const text = (value: string | null): string | null => value?.trim() || null;
    return {
      insurerContact: text(this.draft.insurerContact),
      handlerUserId: this.draft.handlerUserId,
      contributorUserIds: this.contributorUserIds(),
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

  private refreshTimeline(): void {
    this.api.claim(this.caseId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => this.claim.set(updated),
      error: (cause: unknown) => this.error.set(requestErrorMessage(cause, 'No se pudo actualizar el historial.')),
    });
  }

  private hasFormField(fieldName: string): boolean {
    if (fieldName === 'policyBranchId') return this.dimensions().policyBranches.length > 0;
    if (fieldName === 'incidentTypeId') return this.dimensions().incidentTypes.length > 0;
    if (fieldName === 'incidentCauseId') return this.dimensions().incidentCauses.length > 0;
    if (fieldName === 'guaranteeId') return this.dimensions().guarantees.length > 0;
    return fieldName !== 'contributorUserIds' && Object.keys(this.draft).includes(fieldName);
  }

  private focusField(field: string): void {
    this.selectedTabIndex.set(field === 'responsibleName' || field === 'responsibleDetails' ? 1 : 0);
    focusFormField(this.injector, this.elementRef.nativeElement, field);
  }
}
