import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClaimFormComponent } from './claim-form.component';

describe('ClaimFormComponent', () => {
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
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('groups new claim fields into data and responsible-party tabs', async () => {
    const fixture = TestBed.createComponent(ClaimFormComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/contracts').flush([]);
    http.expectOne('/api/claims/handlers').flush([]);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(Array.from(element.querySelectorAll('[role="tab"]'), tab => tab.textContent?.trim()))
      .toEqual(['Datos', 'Tercero / Causante']);
    expect(element.querySelector('[name="externalNumber"]')).not.toBeNull();
    expect(element.querySelector('[name="responsibleName"]')).toBeNull();

    const responsiblePartyTab = Array.from(element.querySelectorAll<HTMLElement>('[role="tab"]'))
      .find(tab => tab.textContent?.includes('Tercero / Causante'));
    responsiblePartyTab!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[name="responsibleName"]')).not.toBeNull();
    expect(element.querySelector('button[type="submit"]')?.textContent).toContain('Crear expediente');
  });

  it('notifies success and opens the new claim detail after creation', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ClaimFormComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/contracts').flush([]);
    http.expectOne('/api/claims/handlers').flush([]);

    fixture.componentInstance['draft'].contractId = 7;
    fixture.componentInstance['draft'].statusId = 11;
    fixture.componentInstance['draft'].externalNumber = 'SIN-7';
    fixture.componentInstance['submit'](true);
    http.expectOne({ method: 'POST', url: '/api/claims' }).flush({ id: 42 });

    expect(snackbarOpen).toHaveBeenCalled();
    expect(snackbarOpen.mock.calls[0][0]).toBe('Expediente creado correctamente.');
    expect(navigate).toHaveBeenCalledWith(['/claims', 42]);
  });

  it('shows duplicate-number conflicts beside the number field, scrolls to it, and avoids a snackbar', async () => {
    const fixture = TestBed.createComponent(ClaimFormComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/contracts').flush([]);
    http.expectOne('/api/claims/handlers').flush([]);
    const numberInput = fixture.nativeElement.querySelector('[name="externalNumber"]') as HTMLInputElement;
    const scrollIntoView = vi.fn();
    Object.defineProperty(numberInput, 'scrollIntoView', { value: scrollIntoView });
    fixture.componentInstance['draft'].contractId = 7;
    fixture.componentInstance['draft'].statusId = 11;
    fixture.componentInstance['draft'].externalNumber = 'SIN-7';

    fixture.componentInstance['submit'](true);
    http.expectOne({ method: 'POST', url: '/api/claims' }).flush({
      message: 'An expediente with this number already exists for the selected contract',
    }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(snackbarOpen).not.toHaveBeenCalled();
    expect(fixture.componentInstance['createState'].error()).toBe('');
    expect(fixture.componentInstance['createState'].fieldErrors()['externalNumber'])
      .toBe('An expediente with this number already exists for the selected contract');
    expect(element.querySelector('[name="externalNumber"]')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#external-number-error')?.textContent)
      .toContain('An expediente with this number already exists for the selected contract');
    expect(document.activeElement).toBe(numberInput);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
  });

  it('returns to the tab containing the first invalid field after submission from another tab', async () => {
    const fixture = TestBed.createComponent(ClaimFormComponent);
    fixture.detectChanges();
    http.expectOne('/api/claims/contracts').flush([{
      id: 7, code: 'MURIMAR', name: 'Murimar', active: true,
      responsibleUserId: null, responsibleUserName: null, responsibleUserActive: false,
    }]);
    http.expectOne('/api/claims/handlers').flush([]);
    fixture.componentInstance['selectContract'](7);
    http.expectOne('/api/claims/contracts/7/statuses').flush([
      { id: 11, code: 'GESTION', label: 'Abierto', category: 'GESTION', sortOrder: 1, initial: true },
    ]);
    http.expectOne('/api/claims/contracts/7/dimensions').flush({
      policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [],
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    (element.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
    expect(document.activeElement).toBe(element.querySelector('[name="externalNumber"]'));
    expect(element.querySelector('#external-number-error')?.textContent).toContain('El número es obligatorio.');
  });
});
