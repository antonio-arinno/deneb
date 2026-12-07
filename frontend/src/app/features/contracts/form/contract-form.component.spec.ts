import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractFormComponent } from './contract-form.component';

describe('ContractFormComponent', () => {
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
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '2' })) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saves dimension changes when editing an existing contract', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ContractFormComponent);
    fixture.detectChanges();

    http.expectOne('/api/contracts/responsibles').flush([{ id: 1, displayName: 'Ana Responsable' }]);
    http.expectOne('/api/contracts/2').flush({
      id: 2, code: 'MURIMAR', name: 'Murimar', active: true,
      responsibleUserId: 1, responsibleUserName: 'Ana Responsable', responsibleUserActive: true,
    });
    http.expectOne('/api/contracts/2/dimensions').flush({
      policyBranches: [{ id: 9, label: 'Ramo existente' }],
      incidentTypes: [],
      incidentCauses: [],
      guarantees: [],
    });
    http.expectOne('/api/contracts/2/statuses').flush({
      catalog: [{ id: 11, label: 'Abierto', category: 'GESTION' }],
      assigned: [{
        id: 21, statusOptionId: 11, label: 'Abierto',
        category: 'GESTION', sortOrder: 1, initial: true,
      }],
    });

    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(Array.from(element.querySelectorAll('[role="tab"]'), tab => tab.textContent?.trim()))
      .toEqual(['General', 'Estados', 'Clasificación']);
    const returnButton: HTMLButtonElement = element.querySelector('.contract-toolbar > button')!;
    const viewClaimsButton = Array.from(element.querySelectorAll<HTMLButtonElement>('.contract-toolbar-actions button'))
      .find(button => button.textContent?.includes('Ver expedientes'))!;
    const activeButton = Array.from(element.querySelectorAll<HTMLButtonElement>('.contract-toolbar-actions button'))
      .find(button => button.textContent?.includes('Dar de baja'))!;
    const saveButton = Array.from(element.querySelectorAll<HTMLButtonElement>('.contract-toolbar-actions button'))
      .find(button => button.textContent?.includes('Guardar cambios'))!;
    expect(returnButton.textContent).toContain('Volver a contratos');
    expect(viewClaimsButton).toBeDefined();
    expect(activeButton).toBeDefined();
    expect(saveButton.getAttribute('type')).toBe('submit');

    returnButton.click();
    expect(navigate).toHaveBeenCalledWith(['/contracts']);
    navigate.mockClear();

    viewClaimsButton.click();
    expect(navigate).toHaveBeenCalledWith(['/claims'], { queryParams: { contractId: 2 } });
    navigate.mockClear();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fixture.componentInstance['form'].controls.name.markAsDirty();
    returnButton.click();
    expect(confirm).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    viewClaimsButton.click();
    expect(confirm).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    viewClaimsButton.click();
    expect(navigate).toHaveBeenCalledWith(['/claims'], { queryParams: { contractId: 2 } });
    navigate.mockClear();
    returnButton.click();
    expect(navigate).toHaveBeenCalledWith(['/contracts']);
    navigate.mockClear();
    confirm.mockRestore();

    activeButton.click();
    const activeRequest = http.expectOne({ method: 'PATCH', url: '/api/contracts/2/active' });
    expect(activeRequest.request.body).toEqual({ active: false });
    activeRequest.flush({
      id: 2, code: 'MURIMAR', name: 'Murimar', active: false,
      responsibleUserId: 1, responsibleUserName: 'Ana Responsable', responsibleUserActive: true,
    });
    fixture.detectChanges();
    expect(element.querySelector('.contract-toolbar-actions button:nth-child(2)')?.textContent).toContain('Reactivar');
    expect(element.querySelector('.form-success')).toBeNull();
    expect(snackbarOpen).toHaveBeenLastCalledWith('Contrato dado de baja.', 'Cerrar', {
      duration: 3500,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });

    element.querySelectorAll<HTMLElement>('[role="tab"]')[2].click();
    fixture.detectChanges();

    fixture.componentInstance['form'].patchValue({ policyBranches: 'Ramo existente\nRamo nuevo' });
    fixture.componentInstance['form'].patchValue({ responsibleUserId: 1 });
    fixture.componentInstance['statuses'].update(statuses => [{
      ...statuses[0],
      label: 'Abierto para todos',
      renameShared: true,
    }]);
    fixture.componentInstance['newStatusForm'].setValue({
      label: 'Revisión exclusiva',
      category: 'PENDIENTE',
    });
    fixture.componentInstance['addNewStatus']();
    fixture.detectChanges();
    saveButton.click();

    const request = http.expectOne({ method: 'PUT', url: '/api/contracts/2' });
    expect(request.request.body).toEqual({
      code: 'MURIMAR',
      name: 'Murimar',
      responsibleUserId: 1,
      policyBranches: ['Ramo existente', 'Ramo nuevo'],
      incidentTypes: [],
      incidentCauses: [],
      guarantees: [],
      statuses: [{
        statusOptionId: 11,
        label: 'Abierto para todos',
        category: 'GESTION',
        sortOrder: 1,
        initial: true,
        renameShared: true,
      }, {
        statusOptionId: null,
        label: 'Revisión exclusiva',
        category: 'PENDIENTE',
        sortOrder: 2,
        initial: false,
        renameShared: false,
      }],
    });
    request.flush({
      id: 2, code: 'MURIMAR', name: 'Murimar', active: false,
      responsibleUserId: 1, responsibleUserName: 'Ana Responsable', responsibleUserActive: true,
    });
    fixture.detectChanges();
    expect(navigate).not.toHaveBeenCalled();
    expect(element.querySelector('.form-success')).toBeNull();
    expect(snackbarOpen).toHaveBeenLastCalledWith('Contrato actualizado.', 'Cerrar', {
      duration: 3500,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });
  });

  it('switches tabs and focuses a contract field reported by the server', async () => {
    const fixture = TestBed.createComponent(ContractFormComponent);
    fixture.detectChanges();

    http.expectOne('/api/contracts/responsibles').flush([]);
    http.expectOne('/api/contracts/2').flush({
      id: 2, code: 'MURIMAR', name: 'Murimar', active: true,
      responsibleUserId: null, responsibleUserName: null, responsibleUserActive: null,
    });
    http.expectOne('/api/contracts/2/dimensions').flush({
      policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [],
    });
    http.expectOne('/api/contracts/2/statuses').flush({
      catalog: [],
      assigned: [{ id: 21, statusOptionId: null, label: 'Abierto',
        category: 'GESTION', sortOrder: 1, initial: true }],
    });
    fixture.detectChanges();

    fixture.componentInstance['submit']();
    http.expectOne({ method: 'PUT', url: '/api/contracts/2' }).flush({
      message: 'La dimensión no es válida.',
      fieldErrors: [{ field: 'policyBranches', message: 'Revisa los ramos de póliza.' }],
    }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const field = fixture.nativeElement.querySelector('[formControlName="policyBranches"]') as HTMLTextAreaElement;
    expect(fixture.componentInstance['selectedTabIndex']()).toBe(2);
    expect(fixture.componentInstance['updateState'].error()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Revisa los ramos de póliza.');
    expect(document.activeElement).toBe(field);
    expect(snackbarOpen).not.toHaveBeenCalled();
  });
});
