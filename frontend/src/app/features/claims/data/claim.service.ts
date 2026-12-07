import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AgendaRequest,
  ClaimHandler,
  ClaimCase,
  ClaimStatusCategory,
  ClaimClassificationOptions,
  ClaimFields,
  ClaimPage,
  ContractStatus,
  CreateClaimRequest,
  InsuranceContract,
} from './claim.models';

@Injectable({ providedIn: 'root' })
export class ClaimService {
  private readonly http = inject(HttpClient);

  contracts(includeInactive = false) {
    if (!includeInactive) return this.http.get<InsuranceContract[]>('/api/claims/contracts');
    const params = new HttpParams().set('includeInactive', true);
    return this.http.get<InsuranceContract[]>('/api/claims/contracts', { params });
  }

  handlers() {
    return this.http.get<ClaimHandler[]>('/api/claims/handlers');
  }

  statuses(contractId: number) {
    return this.http.get<ContractStatus[]>(`/api/claims/contracts/${contractId}/statuses`);
  }

  dimensions(contractId: number) {
    return this.http.get<ClaimClassificationOptions>(`/api/claims/contracts/${contractId}/dimensions`);
  }

  cases(page: number, size: number, filters: {
    contractId?: number;
    categories?: ClaimStatusCategory[];
    number?: string;
  }) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.contractId) params = params.set('contractId', filters.contractId);
    for (const category of filters.categories ?? []) params = params.append('categories', category);
    if (filters.number?.trim()) params = params.set('number', filters.number.trim());
    return this.http.get<ClaimPage>('/api/claims', { params });
  }

  claim(id: number) {
    return this.http.get<ClaimCase>(`/api/claims/${id}`);
  }

  create(request: CreateClaimRequest) {
    return this.http.post<ClaimCase>('/api/claims', request);
  }

  update(id: number, request: ClaimFields) {
    return this.http.put<ClaimCase>(`/api/claims/${id}`, request);
  }

  addNote(id: number, text: string) {
    return this.http.post(`/api/claims/${id}/notes`, { text });
  }

  addAgenda(id: number, request: AgendaRequest) {
    return this.http.post(`/api/claims/${id}/agenda`, request);
  }

  changeStatus(id: number, statusId: number) {
    return this.http.put<ClaimCase>(`/api/claims/${id}/status`, { statusId });
  }
}
