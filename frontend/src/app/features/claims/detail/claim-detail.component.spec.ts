import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NgModel } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClaimCase } from '../data/claim.models';
import { ClaimDetailComponent } from './claim-detail.component';

const claim: ClaimCase = {
  id: 42,
  contractId: 7,
  contractCode: 'MURIMAR',
  contractName: 'Murimar',
  externalNumber: 'SIN-42',
  insuredName: 'Asegurado inicial',
  insuredDetails: null,
  responsibleName: 'Tercero inicial',
  responsibleDetails: null,
  statusId: 11,
  statusLabel: 'Iniciadas gestiones',
  statusCategory: 'GESTION',
  handlerName: null,
  handlerUserId: null,
  contributors: [{ id: 1, displayName: 'Usuario Uno', active: true }],
  insurerContact: null,
  incidentDescription: null,
  damageDescription: null,
  entryDate: null,
  occurrenceDate: null,
  prescriptionDate: null,
  terminationDate: null,
  nextAdvanceDate: null,
  deadlineDate: null,
  reference: null,
  policyBranchId: null,
  policyBranch: null,
  incidentTypeId: null,
  incidentType: null,
  incidentCauseId: null,
  incidentCause: null,
  guaranteeId: null,
  guarantee: null,
  observations: null,
  createdAt: '2026-11-27T08:00:00',
  updatedAt: '2026-11-27T08:00:00',
  timeline: [{
    id: 1,
    kind: 'STATUS_CHANGE',
    text: '',
    code: null,
    scheduledDate: null,
    previousStatusId: 10,
    previousStatusLabel: 'Comenzado',
    newStatusId: 11,
    newStatusLabel: 'Gestionando',
    actorUserId: 1,
    createdAt: '2026-12-05T10:49:00',
  }],
};

describe('ClaimDetailComponent', () => {
  let http: HttpTestingController;
  let snackbarOpen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    snackbarOpen = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open: snackbarOpen } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '42' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('organizes the claim into tabs and preserves edits when switching tabs', async () => {
    const fixture = TestBed.createComponent(ClaimDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/42').flush(claim);
    http.expectOne('/api/claims/contracts/7/statuses').flush([
      { id: 11, code: 'GESTION', label: 'Iniciadas gestiones', category: 'GESTION', sortOrder: 1, initial: true },
    ]);
    http.expectOne('/api/claims/contracts/7/dimensions').flush({
      policyBranches: [],
      incidentTypes: [{ id: 31, label: 'Todo riesgo' }],
      incidentCauses: [],
      guarantees: [],
    });
    http.expectOne('/api/claims/handlers').flush([
      { id: 1, displayName: 'Usuario Uno' },
      { id: 2, displayName: 'Usuario Dos' },
    ]);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.detail-toolbar a')?.textContent).toContain('Volver a expedientes');
    (element.querySelector('[aria-label="Añadir a Usuario Dos como contribuidor"]') as HTMLButtonElement).click();
    const incidentType = fixture.debugElement.query(By.css('[name="incidentTypeId"]'));
    expect((incidentType.nativeElement as HTMLSelectElement).options).toHaveLength(2);
    incidentType.injector.get(NgModel).viewToModelUpdate(31);
    fixture.detectChanges();
    expect(Array.from(element.querySelectorAll('[role="tab"]'), tab => tab.textContent?.trim()))
      .toEqual(['Datos', 'Tercero / Causante', 'Estado', 'Evolutivo', 'Agenda']);

    const tabs = element.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs[3].click();
    fixture.detectChanges();
    const statusChange = element.querySelector<HTMLElement>('.timeline .status-change');
    expect(statusChange?.textContent?.trim()).toBe('Estado: Comenzado → Gestionando');
    expect(statusChange && getComputedStyle(statusChange).display).toBe('block');
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const responsibleName: HTMLInputElement = element.querySelector('[name="responsibleName"]')!;
    responsibleName.value = 'Tercero actualizado';
    responsibleName.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    tabs[0].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((element.querySelector('[name="responsibleName"]') as HTMLInputElement).value)
      .toBe('Tercero actualizado');

    const saveButton: HTMLButtonElement = element.querySelector('button[form="claim-details-form"]')!;
    saveButton.click();
    const update = http.expectOne({ method: 'PUT', url: '/api/claims/42' });
    expect(update.request.body.responsibleName).toBe('Tercero actualizado');
    expect(update.request.body.contributorUserIds).toEqual([1, 2]);
    expect(update.request.body.incidentTypeId).toBe(31);
    update.flush({
      ...claim,
      responsibleName: 'Tercero actualizado',
      incidentTypeId: 31,
      incidentType: 'Todo riesgo',
      contributors: [
        { id: 1, displayName: 'Usuario Uno', active: true },
        { id: 2, displayName: 'Usuario Dos', active: true },
      ],
    });
    fixture.detectChanges();
    expect(element.querySelector('.form-success')).toBeNull();
    expect(snackbarOpen).toHaveBeenLastCalledWith('Datos del expediente guardados.', 'Cerrar', {
      duration: 3500,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });
  });

  it('switches tabs and focuses a claim field reported by the server', async () => {
    const fixture = TestBed.createComponent(ClaimDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/42').flush(claim);
    http.expectOne('/api/claims/contracts/7/statuses').flush([
      { id: 11, code: 'GESTION', label: 'Iniciadas gestiones', category: 'GESTION', sortOrder: 1, initial: true },
    ]);
    http.expectOne('/api/claims/contracts/7/dimensions').flush({
      policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [],
    });
    http.expectOne('/api/claims/handlers').flush([]);
    fixture.detectChanges();

    fixture.componentInstance['draft'].responsibleName = 'Updated';
    fixture.componentInstance['save']();
    http.expectOne({ method: 'PUT', url: '/api/claims/42' }).flush({
      message: 'El nombre no es válido.',
      fieldErrors: [{ field: 'responsibleName', message: 'Revisa el nombre del tercero.' }],
    }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const field = fixture.nativeElement.querySelector('[name="responsibleName"]') as HTMLInputElement;
    expect(fixture.componentInstance['selectedTabIndex']()).toBe(1);
    expect(fixture.componentInstance['fieldError']('responsibleName')).toBe('Revisa el nombre del tercero.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Revisa el nombre del tercero.');
    expect(document.activeElement).toBe(field);
    expect(snackbarOpen).not.toHaveBeenCalled();
  });
});
