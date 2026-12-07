import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClaimListComponent } from './claim-list.component';

describe('ClaimListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('groups the current page by contract and keeps only the total in each header', () => {
    const fixture = TestBed.createComponent(ClaimListComponent);
    fixture.detectChanges();

    http.expectOne('/api/claims/contracts?includeInactive=true').flush([
      { id: 7, code: 'MURIMAR', name: 'Murimar', active: true },
    ]);
    http.expectOne('/api/claims?page=0&size=20').flush({
      content: [{
        id: 41,
        contractId: 7,
        contractName: 'Murimar',
        externalNumber: 'M-2026-41',
        insuredName: 'Asegurado de prueba',
        statusId: 3,
        statusLabel: 'En gestión',
        statusCategory: 'GESTION',
        nextAdvanceDate: null,
        updatedAt: '2026-11-30T10:00:00',
      }],
      number: 0,
      size: 20,
      totalElements: 3,
      totalPages: 1,
      contractSummaries: [{
        contractId: 7,
        contractName: 'Murimar',
        totalCases: 3,
      }],
    });
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const header = element.querySelector('mat-expansion-panel-header');
    expect(header?.textContent).toContain('Murimar');
    expect(header?.textContent).toContain('3 expedientes');
    expect(header?.textContent).not.toContain('Gestión:');
    expect(element.textContent).toContain('M-2026-41');
    expect(Array.from(element.querySelectorAll('mat-label'), label => label.textContent?.trim()))
      .toEqual(['Contrato', 'Categoría', 'Número de siniestro']);
    const filters = element.querySelector<HTMLElement>('.search-filters');
    expect(filters?.querySelectorAll('mat-form-field')).toHaveLength(3);
    expect(filters && getComputedStyle(filters).display).toBe('grid');
    expect(filters && getComputedStyle(filters).gridTemplateColumns).toContain('repeat(3');
    expect(element.querySelectorAll('mat-select')[1].hasAttribute('multiple')).toBe(true);

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const row: HTMLTableRowElement = element.querySelector('tr[role="link"]')!;
    expect(row.getAttribute('aria-label')).toBe('Abrir expediente M-2026-41');
    expect(row.tabIndex).toBe(0);
    row.querySelector<HTMLTableCellElement>('.mat-column-insured')!.click();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(navigate).toHaveBeenCalledTimes(3);
    expect(navigate).toHaveBeenLastCalledWith(['/claims', 41]);
  });
});
