export interface InsuranceContract {
  id: number;
  code: string;
  name: string;
  active: boolean;
  responsibleUserId: number | null;
  responsibleUserName: string | null;
  responsibleUserActive: boolean;
}

export interface ContractResponsibleOption {
  id: number;
  displayName: string;
}

export interface ContractDimensionOption {
  id: number;
  label: string;
}

export interface ContractDimensionConfiguration {
  policyBranches: ContractDimensionOption[];
  incidentTypes: ContractDimensionOption[];
  incidentCauses: ContractDimensionOption[];
  guarantees: ContractDimensionOption[];
}

export interface ContractDimensionValues {
  policyBranches: string[];
  incidentTypes: string[];
  incidentCauses: string[];
  guarantees: string[];
}

export interface ContractStatusOption {
  id: number;
  label: string;
  category: string;
}

export interface ContractStatusAssignment {
  id: number;
  statusOptionId: number;
  label: string;
  category: string;
  sortOrder: number;
  initial: boolean;
}

export interface ContractStatusConfiguration {
  catalog: ContractStatusOption[];
  assigned: ContractStatusAssignment[];
}

export interface ContractStatusValue {
  statusOptionId: number | null;
  label: string;
  category: string;
  sortOrder: number;
  initial: boolean;
  renameShared: boolean;
}

export interface CreateContractRequest extends ContractDimensionValues {
  code: string;
  name: string;
  templateContractId: number;
  responsibleUserId: number | null;
  statuses: ContractStatusValue[];
}

export interface UpdateContractRequest extends ContractDimensionValues {
  code: string;
  name: string;
  responsibleUserId: number | null;
  statuses: ContractStatusValue[];
}

export interface UpdateContractStatusesRequest {
  statuses: ContractStatusValue[];
}
