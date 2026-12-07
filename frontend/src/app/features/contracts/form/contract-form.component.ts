import { Component, DestroyRef, ElementRef, computed, inject, Injector, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { FormStateService } from '@core/ui/form-state.service';
import { requestErrorMessage, serverFieldErrors } from '@core/http/api-error-mapping';
import { focusFormField } from '@shared/ui/focus-form-field';
import { ContractService } from '../data/contract.service';
import {
  ContractResponsibleOption,
  ContractStatusOption,
  ContractStatusValue,
  InsuranceContract,
} from '../data/contract.models';

const INITIAL_CONTRACT_CODES = new Set(['HELVETIA', 'MURIMAR', 'OCCIDENT']);
const STATUS_CATEGORIES = ['GESTION', 'RESPONSABILIDAD', 'PENDIENTE', 'JUDICIAL', 'COBRO', 'CERRADO'];

interface StatusDraft extends ContractStatusValue {
  key: string;
}

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatTabsModule],
  templateUrl: './contract-form.component.html',
  styleUrl: './contract-form.component.scss',
})
export class ContractFormComponent {
  private readonly api = inject(ContractService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly createState = inject(FormStateService).createState();
  protected readonly updateState = inject(FormStateService).createState();
  protected readonly contractId = signal<number | null>(null);
  protected readonly templates = signal<InsuranceContract[]>([]);
  protected readonly responsibles = signal<ContractResponsibleOption[]>([]);
  protected readonly responsiblesLoaded = signal(false);
  protected readonly responsiblesError = signal<string | null>(null);
  protected readonly inactiveResponsible = signal<{ id: number; displayName: string } | null>(null);
  protected readonly codeLocked = signal(false);
  protected readonly saving = signal(false);
  protected readonly changingActive = signal(false);
  protected readonly contractActive = signal<boolean | null>(null);
  protected readonly loading = signal(false);
  protected readonly configurationLoaded = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedTabIndex = signal(0);
  protected readonly statusCatalog = signal<ContractStatusOption[]>([]);
  protected readonly statuses = signal<StatusDraft[]>([]);
  private readonly statusConfigurationDirty = signal(false);
  protected readonly statusCategories = STATUS_CATEGORIES;
  protected readonly selectedStatusOptionId = signal<number | null>(null);
  protected readonly availableStatusOptions = computed(() => {
    const assigned = new Set(this.statuses().map(status => status.statusOptionId)
      .filter((id): id is number => id !== null));
    return this.statusCatalog().filter(option => !assigned.has(option.id));
  });
  private statusDraftSequence = 0;
  protected readonly form = this.formBuilder.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(30), Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]*$/)]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    templateContractId: [0, [Validators.required, Validators.min(1)]],
    responsibleUserId: [0],
    policyBranches: [''],
    incidentTypes: [''],
    incidentCauses: [''],
    guarantees: [''],
  });
  protected readonly newStatusForm = this.formBuilder.nonNullable.group({
    label: ['', [Validators.required, Validators.maxLength(120)]],
    category: ['GESTION', [Validators.required]],
  });

  constructor() {
    this.loadResponsibles();
    this.watchFieldError('code', this.form.controls.code.valueChanges);
    this.watchFieldError('name', this.form.controls.name.valueChanges);
    this.watchFieldError('templateContractId', this.form.controls.templateContractId.valueChanges);
    this.watchFieldError('responsibleUserId', this.form.controls.responsibleUserId.valueChanges);
    this.watchFieldError('policyBranches', this.form.controls.policyBranches.valueChanges);
    this.watchFieldError('incidentTypes', this.form.controls.incidentTypes.valueChanges);
    this.watchFieldError('incidentCauses', this.form.controls.incidentCauses.valueChanges);
    this.watchFieldError('guarantees', this.form.controls.guarantees.valueChanges);
    this.watchFieldError('label', this.newStatusForm.controls.label.valueChanges);
    this.watchFieldError('category', this.newStatusForm.controls.category.valueChanges);
    this.form.controls.templateContractId.valueChanges.pipe(
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(templateId => {
      if (this.contractId() === null && templateId > 0) this.loadStatusConfiguration(templateId);
    });
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const idText = params.get('id');
      if (idText === null) {
        this.form.controls.templateContractId.setValidators([Validators.required, Validators.min(1)]);
        this.form.controls.templateContractId.updateValueAndValidity();
        this.loadTemplates();
        return;
      }
      const id = Number(idText);
      if (!Number.isSafeInteger(id) || id < 1) {
        this.error.set('El identificador del contrato no es válido.');
        return;
      }
      this.form.controls.templateContractId.clearValidators();
      this.form.controls.templateContractId.updateValueAndValidity();
      this.contractId.set(id);
      this.loadContract(id);
    });
  }

  protected submit(): void {
    if (this.saving() || this.changingActive() || !this.configurationLoaded() || !this.responsiblesLoaded()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const field = Object.keys(this.form.controls)
        .find(name => this.form.controls[name as keyof typeof this.form.controls].invalid);
      if (field) this.focusField(field);
      return;
    }
    if (!this.validStatuses()) return;
    this.saving.set(true);
    this.error.set(null);
    const creating = this.contractId() === null;
    const requestId = creating ? this.createState.start() : this.updateState.start();
    const value = this.form.getRawValue();
    const dimensions = {
      policyBranches: this.parseValues(value.policyBranches),
      incidentTypes: this.parseValues(value.incidentTypes),
      incidentCauses: this.parseValues(value.incidentCauses),
      guarantees: this.parseValues(value.guarantees),
    };
    const statuses = this.statuses().map(({ key: _key, ...status }) => status);
    const responsibleUserId = value.responsibleUserId || null;
    const request = this.contractId() === null
      ? this.api.create({ code: value.code.trim().toUpperCase(), name: value.name.trim(),
        templateContractId: value.templateContractId, responsibleUserId, ...dimensions, statuses })
      : this.api.update(this.contractId()!, { code: value.code.trim().toUpperCase(), name: value.name.trim(),
        responsibleUserId, ...dimensions, statuses });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: contract => {
        this.saving.set(false);
        if (creating) {
          this.createState.succeed(requestId, 'Contrato creado correctamente.');
          void this.router.navigate(['/contracts', contract.id]);
          return;
        }
        this.contractActive.set(contract.active);
        this.form.markAsPristine();
        this.statusConfigurationDirty.set(false);
        this.updateState.succeed(requestId, 'Contrato actualizado.');
      },
      error: (cause: unknown) => {
        const message = requestErrorMessage(cause, creating
          ? 'No se pudo crear el contrato.' : 'No se pudo guardar el contrato.');
        let fieldErrors = serverFieldErrors(cause);
        if (cause instanceof HttpErrorResponse && cause.status === 409 && !fieldErrors['code']) {
          fieldErrors = { ...fieldErrors, code: message };
        }
        const fieldsWithErrors = Object.keys(fieldErrors).filter(field => fieldErrors[field]);
        const focusedField = fieldsWithErrors.find(field =>
          (this.form.get(field) || this.newStatusForm.get(field)) && this.hasFormField(field));
        const allErrorsHaveVisibleFields = fieldsWithErrors.every(field => this.hasFormField(field));
        const formMessage = focusedField && allErrorsHaveVisibleFields ? '' : message;
        if (creating) this.createState.fail(requestId, formMessage, fieldErrors);
        else this.updateState.fail(requestId, formMessage, fieldErrors);
        for (const field of Object.keys(fieldErrors)) {
          const control = this.form.get(field) ?? this.newStatusForm.get(field);
          if (control) {
            control.markAsTouched();
            control.setErrors({ ...control.errors, server: true });
          }
        }
        if (focusedField) this.focusField(focusedField);
        this.saving.set(false);
      },
    });
  }

  protected loadResponsibles(): void {
    this.responsiblesError.set(null);
    this.responsiblesLoaded.set(false);
    this.api.responsibles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: responsibles => {
        this.responsibles.set(responsibles);
        this.responsiblesLoaded.set(true);
      },
      error: (cause: unknown) => {
        this.responsiblesError.set(requestErrorMessage(cause, 'No se pudieron cargar los usuarios activos.'));
      },
    });
  }

  protected returnToContracts(): void {
    if (!this.confirmLeaving('volver a la lista de contratos')) return;
    void this.router.navigate(['/contracts']);
  }

  protected contractFieldError(field: string): string | undefined {
    const errors = this.contractId() === null ? this.createState.fieldErrors() : this.updateState.fieldErrors();
    return errors[field];
  }

  protected viewClaims(): void {
    const id = this.contractId();
    if (id === null) return;
    if (!this.confirmLeaving('ver los expedientes')) return;
    void this.router.navigate(['/claims'], { queryParams: { contractId: id } });
  }

  protected toggleActive(): void {
    const id = this.contractId();
    const active = this.contractActive();
    if (id === null || active === null || this.saving() || this.changingActive()) return;
    this.changingActive.set(true);
    this.error.set(null);
    const requestId = this.updateState.start();
    this.api.setActive(id, !active).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        this.contractActive.set(updated.active);
        this.updateState.succeed(requestId, updated.active ? 'Contrato reactivado.' : 'Contrato dado de baja.');
        this.changingActive.set(false);
      },
      error: (cause: unknown) => {
        this.updateState.clear();
        this.error.set(requestErrorMessage(cause, 'No se pudo actualizar el estado del contrato.'));
        this.changingActive.set(false);
      },
    });
  }

  private loadTemplates(): void {
    this.loading.set(true);
    this.api.templates().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: templates => {
        this.templates.set(templates);
        if (templates.length > 0) this.form.controls.templateContractId.setValue(templates[0].id);
        else {
          this.statuses.set([]);
          this.configurationLoaded.set(false);
        }
        this.loading.set(false);
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los contratos modelo.'));
        this.loading.set(false);
      },
    });
  }

  private loadContract(id: number): void {
    this.loading.set(true);
    this.configurationLoaded.set(false);
    forkJoin({
      contract: this.api.contract(id),
      dimensions: this.api.dimensions(id),
      statuses: this.api.statuses(id),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ contract, dimensions, statuses }) => {
        this.form.patchValue({
          code: contract.code,
          name: contract.name,
          responsibleUserId: contract.responsibleUserId ?? 0,
          policyBranches: dimensions.policyBranches.map(option => option.label).join('\n'),
          incidentTypes: dimensions.incidentTypes.map(option => option.label).join('\n'),
          incidentCauses: dimensions.incidentCauses.map(option => option.label).join('\n'),
          guarantees: dimensions.guarantees.map(option => option.label).join('\n'),
        });
        this.contractActive.set(contract.active);
        this.statusConfigurationDirty.set(false);
        this.inactiveResponsible.set(contract.responsibleUserId !== null && !contract.responsibleUserActive
          ? { id: contract.responsibleUserId, displayName: contract.responsibleUserName ?? 'Usuario' }
          : null);
        this.codeLocked.set(INITIAL_CONTRACT_CODES.has(contract.code));
        this.setStatusConfiguration(statuses);
        this.configurationLoaded.set(true);
        this.loading.set(false);
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudo cargar la configuración del contrato.'));
        this.loading.set(false);
      },
    });
  }

  private loadStatusConfiguration(contractId: number): void {
    this.loading.set(true);
    this.configurationLoaded.set(false);
    this.api.statuses(contractId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: configuration => {
        this.setStatusConfiguration(configuration);
        this.configurationLoaded.set(true);
        this.loading.set(false);
      },
      error: (cause: unknown) => {
        this.error.set(requestErrorMessage(cause, 'No se pudieron cargar los estados del contrato modelo.'));
        this.loading.set(false);
      },
    });
  }

  private setStatusConfiguration(configuration: {
    catalog: ContractStatusOption[];
    assigned: Array<{
      statusOptionId: number; label: string; category: string;
      sortOrder: number; initial: boolean;
    }>;
  }): void {
    this.statusCatalog.set(configuration.catalog);
    this.statuses.set(configuration.assigned.map(status => ({
      key: this.newStatusKey(),
      statusOptionId: status.statusOptionId,
      label: status.label,
      category: status.category,
      sortOrder: status.sortOrder,
      initial: status.initial,
      renameShared: false,
    })));
    this.statusConfigurationDirty.set(false);
  }

  protected selectStatusToAdd(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedStatusOptionId.set(value ? Number(value) : null);
  }

  protected addSelectedStatus(): void {
    const option = this.availableStatusOptions().find(
      candidate => candidate.id === this.selectedStatusOptionId(),
    );
    if (!option) return;
    this.statuses.update(current => [...current, {
      key: this.newStatusKey(),
      statusOptionId: option.id,
      label: option.label,
      category: option.category,
      sortOrder: current.length + 1,
      initial: current.length === 0,
      renameShared: false,
    }]);
    this.statusConfigurationDirty.set(true);
    this.selectedStatusOptionId.set(null);
  }

  protected addNewStatus(): void {
    if (this.newStatusForm.invalid) {
      this.newStatusForm.markAllAsTouched();
      const field = Object.keys(this.newStatusForm.controls)
        .find(name => this.newStatusForm.controls[name as keyof typeof this.newStatusForm.controls].invalid);
      if (field) this.focusField(field);
      return;
    }
    const value = this.newStatusForm.getRawValue();
    this.statuses.update(current => [...current, {
      key: this.newStatusKey(),
      statusOptionId: null,
      label: value.label.trim(),
      category: value.category,
      sortOrder: current.length + 1,
      initial: current.length === 0,
      renameShared: false,
    }]);
    this.statusConfigurationDirty.set(true);
    this.newStatusForm.reset({ label: '', category: 'GESTION' });
  }

  protected updateStatusLabel(key: string, event: Event): void {
    const label = (event.target as HTMLInputElement).value;
    this.statuses.update(current => current.map(status => status.key === key ? { ...status, label } : status));
    this.statusConfigurationDirty.set(true);
  }

  protected updateStatusOrder(key: string, event: Event): void {
    const sortOrder = Number((event.target as HTMLInputElement).value);
    this.statuses.update(current => current.map(status => status.key === key ? { ...status, sortOrder } : status));
    this.statusConfigurationDirty.set(true);
  }

  protected setSharedRename(key: string, event: Event): void {
    const renameShared = (event.target as HTMLInputElement).checked;
    this.statuses.update(current => current.map(status =>
      status.key === key ? { ...status, renameShared } : status));
    this.statusConfigurationDirty.set(true);
  }

  protected setInitialStatus(key: string): void {
    this.statuses.update(current => current.map(status => ({ ...status, initial: status.key === key })));
    this.statusConfigurationDirty.set(true);
  }

  protected removeStatus(key: string): void {
    const current = this.statuses();
    if (current.length <= 1) {
      this.error.set('El contrato debe conservar al menos un estado.');
      return;
    }
    const removed = current.find(status => status.key === key);
    const remaining = current.filter(status => status.key !== key);
    if (removed?.initial) remaining[0].initial = true;
    this.statuses.set(remaining.map((status, index) => ({ ...status, sortOrder: index + 1 })));
    this.statusConfigurationDirty.set(true);
    this.error.set(null);
  }

  private newStatusKey(): string {
    this.statusDraftSequence += 1;
    return `status-${this.statusDraftSequence}`;
  }

  private confirmLeaving(destination: string): boolean {
    const hasUnsavedChanges = this.form.dirty || this.newStatusForm.dirty || this.statusConfigurationDirty();
    return !hasUnsavedChanges
      || window.confirm(`Hay cambios sin guardar. ¿Quieres salir sin guardarlos y ${destination}?`);
  }

  private clearFieldError(field: string): void {
    this.createState.clearFieldError(field);
    this.updateState.clearFieldError(field);
  }

  private watchFieldError(field: string, valueChanges: Observable<unknown>): void {
    valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.clearFieldError(field));
  }

  private focusField(field: string): void {
    this.selectedTabIndex.set(
      ['policyBranches', 'incidentTypes', 'incidentCauses', 'guarantees'].includes(field) ? 2
        : ['label', 'category'].includes(field) ? 1 : 0,
    );
    focusFormField(this.injector, this.elementRef.nativeElement, field);
  }

  private hasFormField(fieldName: string): boolean {
    if (fieldName === 'templateContractId') return this.contractId() === null;
    return ['code', 'name', 'responsibleUserId', 'policyBranches', 'incidentTypes',
      'incidentCauses', 'guarantees', 'label', 'category'].includes(fieldName);
  }

  private validStatuses(): boolean {
    const statuses = this.statuses();
    const validOrders = statuses.every(status => Number.isInteger(status.sortOrder) && status.sortOrder > 0);
    const uniqueOrders = new Set(statuses.map(status => status.sortOrder)).size === statuses.length;
    if (statuses.length === 0 || statuses.length > 100
        || statuses.filter(status => status.initial).length !== 1
        || statuses.some(status => !status.label.trim() || status.label.trim().length > 120)
        || !validOrders || !uniqueOrders) {
      this.error.set('Revisa los estados: debe haber entre 1 y 100, un único estado inicial y órdenes únicos válidos.');
      return false;
    }
    return true;
  }

  private parseValues(values: string): string[] {
    const seen = new Set<string>();
    return values.split(/\r?\n/)
      .map(value => value.trim())
      .filter(value => {
        const key = value.toLocaleLowerCase();
        if (!value || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }
}
