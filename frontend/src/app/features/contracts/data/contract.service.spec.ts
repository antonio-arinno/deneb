import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ContractService } from './contract.service';

describe('ContractService', () => {
  let service: ContractService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ContractService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('creates, updates and toggles a contract through tenant-scoped endpoints', () => {
    service.responsibles().subscribe();
    const responsibles = http.expectOne('/api/contracts/responsibles');
    expect(responsibles.request.method).toBe('GET');
    responsibles.flush([]);

    service.contracts().subscribe();
    const list = http.expectOne('/api/contracts');
    expect(list.request.method).toBe('GET');
    list.flush([]);

    const dimensions = { policyBranches: [], incidentTypes: [], incidentCauses: [], guarantees: [] };
    const createRequest = {
      code: 'NUEVO', name: 'Nuevo contrato', templateContractId: 3, responsibleUserId: null,
      ...dimensions, statuses: [],
    };
    service.create(createRequest).subscribe();
    const create = http.expectOne('/api/contracts');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(createRequest);
    create.flush({});

    service.update(12, { code: 'NUEVO', name: 'Nombre actualizado', responsibleUserId: null,
      ...dimensions, statuses: [] }).subscribe();
    const update = http.expectOne('/api/contracts/12');
    expect(update.request.method).toBe('PUT');
    update.flush({});

    service.statuses(12).subscribe();
    const statusConfiguration = http.expectOne('/api/contracts/12/statuses');
    expect(statusConfiguration.request.method).toBe('GET');
    statusConfiguration.flush({ catalog: [], assigned: [] });

    service.updateStatuses(12, { statuses: [] }).subscribe();
    const updateStatuses = http.expectOne('/api/contracts/12/statuses');
    expect(updateStatuses.request.method).toBe('PUT');
    updateStatuses.flush(null);

    service.setActive(12, false).subscribe();
    const inactive = http.expectOne('/api/contracts/12/active');
    expect(inactive.request.method).toBe('PATCH');
    expect(inactive.request.body).toEqual({ active: false });
    inactive.flush({});
  });
});
