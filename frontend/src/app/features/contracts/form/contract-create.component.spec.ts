import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractFormComponent } from './contract-form.component';

describe('ContractFormComponent creation', () => {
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
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({})) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('focuses a duplicate code error and then notifies success', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ContractFormComponent);
    fixture.detectChanges();

    http.expectOne('/api/contracts/responsibles').flush([]);
    http.expectOne('/api/claims/contracts').flush([{
      id: 9, code: 'MODELO', name: 'Contrato modelo', active: true,
      responsibleUserId: null, responsibleUserName: null, responsibleUserActive: false,
    }]);
    fixture.detectChanges();
    http.expectOne('/api/contracts/9/statuses').flush({
      catalog: [{ id: 1, label: 'Abierto', category: 'GESTION' }],
      assigned: [{
        id: 2, statusOptionId: 1, label: 'Abierto',
        category: 'GESTION', sortOrder: 1, initial: true,
      }],
    });

    fixture.componentInstance['form'].patchValue({ code: 'NUEVO', name: 'Contrato nuevo' });
    fixture.componentInstance['submit']();
    http.expectOne({ method: 'POST', url: '/api/contracts' }).flush({
      message: 'Ya existe un contrato con ese código.',
    }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(snackbarOpen).not.toHaveBeenCalled();
    expect(fixture.componentInstance['createState'].fieldErrors()['code'])
      .toContain('Ya existe un contrato con ese código.');
    const codeInput = fixture.nativeElement.querySelector('[formControlName="code"]') as HTMLInputElement;
    expect(document.activeElement).toBe(codeInput);

    fixture.componentInstance['form'].controls.code.setValue('NUEVO-2');
    fixture.detectChanges();
    fixture.componentInstance['submit']();
    http.expectOne({ method: 'POST', url: '/api/contracts' }).flush({
      id: 10, code: 'NUEVO-2', name: 'Contrato nuevo', active: true,
      responsibleUserId: null, responsibleUserName: null, responsibleUserActive: false,
    });

    expect(snackbarOpen).toHaveBeenCalled();
    expect(snackbarOpen.mock.calls[0][0]).toBe('Contrato creado correctamente.');
    expect(navigate).toHaveBeenCalledWith(['/contracts', 10]);
  });
});
