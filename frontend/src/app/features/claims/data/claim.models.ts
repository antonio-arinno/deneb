export type ClaimStatusCategory =
  | 'GESTION'
  | 'PENDIENTE'
  | 'RESPONSABILIDAD'
  | 'COBRO'
  | 'JUDICIAL'
  | 'CERRADO';

export interface InsuranceContract {
  id: number;
  code: 'HELVETIA' | 'MURIMAR' | 'OCCIDENT' | string;
  name: string;
}

export interface ClaimHandler {
  id: number;
  displayName: string;
}

export interface ClaimContributor extends ClaimHandler {
  active: boolean;
}

export interface ContractStatus {
  id: number;
  code: string;
  label: string;
  category: ClaimStatusCategory;
  sortOrder: number;
  initial: boolean;
}

export interface ClaimDimensionOption {
  id: number;
  label: string;
}

export interface ClaimClassificationOptions {
  policyBranches: ClaimDimensionOption[];
  incidentTypes: ClaimDimensionOption[];
  incidentCauses: ClaimDimensionOption[];
  guarantees: ClaimDimensionOption[];
}

export type TimelineKind = 'NOTE' | 'AGENDA' | 'STATUS_CHANGE';

export interface ClaimTimelineEntry {
  id: number;
  kind: TimelineKind;
  text: string;
  code: string | null;
  scheduledDate: string | null;
  previousStatusId: number | null;
  previousStatusLabel: string | null;
  newStatusId: number | null;
  newStatusLabel: string | null;
  actorUserId: number;
  createdAt: string;
}

export interface ClaimListItem {
  id: number;
  contractId: number;
  contractName: string;
  externalNumber: string;
  insuredName: string | null;
  statusId: number;
  statusLabel: string;
  statusCategory: ClaimStatusCategory;
  nextAdvanceDate: string | null;
  updatedAt: string;
}

export interface ContractClaimSummary {
  contractId: number;
  contractName: string;
  totalCases: number;
}

export interface ClaimCase extends ClaimListItem {
  contractCode: string;
  handlerName: string | null;
  insurerContact: string | null;
  handlerUserId: number | null;
  contributors: ClaimContributor[];
  insuredDetails: string | null;
  responsibleName: string | null;
  responsibleDetails: string | null;
  incidentDescription: string | null;
  damageDescription: string | null;
  entryDate: string | null;
  occurrenceDate: string | null;
  prescriptionDate: string | null;
  terminationDate: string | null;
  deadlineDate: string | null;
  reference: string | null;
  policyBranchId: number | null;
  policyBranch: string | null;
  incidentTypeId: number | null;
  incidentType: string | null;
  incidentCauseId: number | null;
  incidentCause: string | null;
  guaranteeId: number | null;
  guarantee: string | null;
  observations: string | null;
  createdAt: string;
  timeline: ClaimTimelineEntry[];
}

export interface ClaimPage {
  content: ClaimListItem[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  contractSummaries: ContractClaimSummary[];
}

export interface ClaimFields {
  insurerContact: string | null;
  handlerUserId: number | null;
  contributorUserIds: number[];
  insuredName: string | null;
  insuredDetails: string | null;
  responsibleName: string | null;
  responsibleDetails: string | null;
  incidentDescription: string | null;
  damageDescription: string | null;
  entryDate: string | null;
  occurrenceDate: string | null;
  prescriptionDate: string | null;
  terminationDate: string | null;
  nextAdvanceDate: string | null;
  deadlineDate: string | null;
  reference: string | null;
  policyBranchId: number | null;
  incidentTypeId: number | null;
  incidentCauseId: number | null;
  guaranteeId: number | null;
  observations: string | null;
}

export interface CreateClaimRequest extends ClaimFields {
  contractId: number;
  statusId: number;
  externalNumber: string;
}

export interface AgendaRequest {
  scheduledDate: string;
  code: string | null;
  text: string;
}
