import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ClaimService } from './claim.service';

describe('ClaimService', () => {
  let service: ClaimService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ClaimService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads contract-scoped statuses and case pages filtered by multiple categories without tenant IDs', () => {
    service.contracts(true).subscribe();
    const contracts = http.expectOne('/api/claims/contracts?includeInactive=true');
    expect(contracts.request.method).toBe('GET');
    contracts.flush([]);

    service.handlers().subscribe();
    const handlers = http.expectOne('/api/claims/handlers');
    expect(handlers.request.method).toBe('GET');
    handlers.flush([]);

    service.statuses(4).subscribe();
    const statuses = http.expectOne('/api/claims/contracts/4/statuses');
    expect(statuses.request.method).toBe('GET');
    statuses.flush([]);

    service.cases(1, 10, {
      contractId: 4,
      categories: ['GESTION', 'COBRO'],
      number: ' ab-2 ',
    }).subscribe();
    const page = http.expectOne(
      '/api/claims?page=1&size=10&contractId=4&categories=GESTION&categories=COBRO&number=ab-2',
    );
    expect(page.request.method).toBe('GET');
    expect(page.request.urlWithParams).not.toContain('companyId');
    page.flush({ content: [], number: 1, size: 10, totalElements: 0, totalPages: 0, contractSummaries: [] });
  });

  it('posts notes, agenda actions, and status changes to the selected case', () => {
    service.addNote(12, 'Seguimiento').subscribe();
    const note = http.expectOne('/api/claims/12/notes');
    expect(note.request.method).toBe('POST');
    expect(note.request.body).toEqual({ text: 'Seguimiento' });
    note.flush({});

    const agenda = { scheduledDate: '2026-12-10', code: 'LLAMAR', text: 'Revisar respuesta' };
    service.addAgenda(12, agenda).subscribe();
    const action = http.expectOne('/api/claims/12/agenda');
    expect(action.request.method).toBe('POST');
    expect(action.request.body).toEqual(agenda);
    action.flush({});

    service.changeStatus(12, 9).subscribe();
    const status = http.expectOne('/api/claims/12/status');
    expect(status.request.method).toBe('PUT');
    expect(status.request.body).toEqual({ statusId: 9 });
    status.flush({});
  });
});
