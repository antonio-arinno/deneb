import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  ContractDimensionConfiguration,
  ContractResponsibleOption,
  ContractStatusConfiguration,
  CreateContractRequest,
  InsuranceContract,
  UpdateContractRequest,
  UpdateContractStatusesRequest,
} from './contract.models';

@Injectable({ providedIn: 'root' })
export class ContractService {
  private readonly http = inject(HttpClient);

  contracts() {
    return this.http.get<InsuranceContract[]>('/api/contracts');
  }

  contract(id: number) {
    return this.http.get<InsuranceContract>(`/api/contracts/${id}`);
  }

  responsibles() {
    return this.http.get<ContractResponsibleOption[]>('/api/contracts/responsibles');
  }

  dimensions(id: number) {
    return this.http.get<ContractDimensionConfiguration>(`/api/contracts/${id}/dimensions`);
  }

  statuses(id: number) {
    return this.http.get<ContractStatusConfiguration>(`/api/contracts/${id}/statuses`);
  }

  updateStatuses(id: number, request: UpdateContractStatusesRequest) {
    return this.http.put<void>(`/api/contracts/${id}/statuses`, request);
  }

  templates() {
    return this.http.get<InsuranceContract[]>('/api/claims/contracts');
  }

  create(request: CreateContractRequest) {
    return this.http.post<InsuranceContract>('/api/contracts', request);
  }

  update(id: number, request: UpdateContractRequest) {
    return this.http.put<InsuranceContract>(`/api/contracts/${id}`, request);
  }

  setActive(id: number, active: boolean) {
    return this.http.patch<InsuranceContract>(`/api/contracts/${id}/active`, { active });
  }
}
