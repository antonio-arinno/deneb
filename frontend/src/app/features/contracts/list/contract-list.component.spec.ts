import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractListComponent } from './contract-list.component';

describe('ContractListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('opens a contract from its row by mouse or keyboard without row actions', () => {
    const fixture = TestBed.createComponent(ContractListComponent);
    fixture.detectChanges();
    http.expectOne('/api/contracts').flush([{
      id: 2,
      code: 'MURIMAR',
      name: 'Murimar',
      active: true,
      responsibleUserId: 7,
      responsibleUserName: 'Ana Responsable',
      responsibleUserActive: true,
    }]);
    fixture.detectChanges();

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element: HTMLElement = fixture.nativeElement;
    const row: HTMLTableRowElement = element.querySelector('tr[role="link"]')!;
    expect(row.getAttribute('aria-label')).toBe('Modificar contrato Murimar');
    expect(row.tabIndex).toBe(0);
    expect(element.querySelector('th[mat-header-cell]:last-child')?.textContent?.trim()).toBe('Estado');
    expect(row.querySelectorAll('button, a')).toHaveLength(0);

    row.querySelector<HTMLTableCellElement>('.mat-column-responsible')!.click();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(navigate).toHaveBeenCalledTimes(3);
    expect(navigate).toHaveBeenLastCalledWith(['/contracts', 2]);
  });
});
