package com.arinno.deneb.web.contract;

import com.arinno.deneb.claims.application.ClaimManagementService.CaseFields;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class ClaimContracts {
    private ClaimContracts() {
    }

    public record CreateCaseRequest(
            @NotNull Long contractId,
            Long statusId,
            @NotBlank @Size(max = 100) String externalNumber,
            @Size(max = 160) String insurerContact,
            Long handlerUserId,
            @Size(max = 100) List<@NotNull Long> contributorUserIds,
            @Size(max = 200) String insuredName,
            String insuredDetails,
            @Size(max = 200) String responsibleName,
            String responsibleDetails,
            String incidentDescription,
            String damageDescription,
            LocalDate entryDate,
            LocalDate occurrenceDate,
            LocalDate prescriptionDate,
            LocalDate terminationDate,
            LocalDate nextAdvanceDate,
            LocalDate deadlineDate,
            @Size(max = 100) String reference,
            Long policyBranchId,
            Long incidentTypeId,
            Long incidentCauseId,
            Long guaranteeId,
            String observations) {
        public CaseFields fields() {
            return new CaseFields(insurerContact, handlerUserId, contributorUserIds, insuredName, insuredDetails,
                    responsibleName, responsibleDetails, incidentDescription, damageDescription,
                    entryDate, occurrenceDate, prescriptionDate, terminationDate, nextAdvanceDate,
                    deadlineDate, reference, policyBranchId, incidentTypeId, incidentCauseId,
                    guaranteeId, observations);
        }
    }

    public record UpdateCaseRequest(
            @Size(max = 160) String insurerContact,
            Long handlerUserId,
            @Size(max = 100) List<@NotNull Long> contributorUserIds,
            @Size(max = 200) String insuredName,
            String insuredDetails,
            @Size(max = 200) String responsibleName,
            String responsibleDetails,
            String incidentDescription,
            String damageDescription,
            LocalDate entryDate,
            LocalDate occurrenceDate,
            LocalDate prescriptionDate,
            LocalDate terminationDate,
            LocalDate nextAdvanceDate,
            LocalDate deadlineDate,
            @Size(max = 100) String reference,
            Long policyBranchId,
            Long incidentTypeId,
            Long incidentCauseId,
            Long guaranteeId,
            String observations) {
        public CaseFields fields() {
            return new CaseFields(insurerContact, handlerUserId, contributorUserIds, insuredName, insuredDetails,
                    responsibleName, responsibleDetails, incidentDescription, damageDescription,
                    entryDate, occurrenceDate, prescriptionDate, terminationDate, nextAdvanceDate,
                    deadlineDate, reference, policyBranchId, incidentTypeId, incidentCauseId,
                    guaranteeId, observations);
        }
    }

    public record NoteRequest(@NotBlank @Size(max = 4000) String text) {
    }

    public record AgendaRequest(@NotNull LocalDate scheduledDate, @Size(max = 40) String code,
                                @NotBlank @Size(max = 2000) String text) {
    }

    public record StatusRequest(@NotNull Long statusId) {
    }

    public record ContractResponse(Long id, String code, String name, boolean active) {
    }

    public record HandlerResponse(Long id, String displayName) {
    }

    public record ContributorResponse(Long id, String displayName, boolean active) {
    }

    public record DimensionOptionResponse(Long id, String label) {
    }

    public record ClassificationOptionsResponse(List<DimensionOptionResponse> policyBranches,
                                                List<DimensionOptionResponse> incidentTypes,
                                                List<DimensionOptionResponse> incidentCauses,
                                                List<DimensionOptionResponse> guarantees) {
    }

    public record StatusResponse(Long id, String label, String category,
                                 int sortOrder, boolean initial) {
    }

    public record TimelineEntryResponse(Long id, String kind, String text, String code,
                                        LocalDate scheduledDate, Long previousStatusId, String previousStatusLabel,
                                        Long newStatusId, String newStatusLabel, Long actorUserId,
                                        LocalDateTime createdAt) {
    }

    public record CaseListItem(Long id, Long contractId, String contractName, String externalNumber,
                               String insuredName, Long statusId, String statusLabel, String statusCategory,
                               LocalDate nextAdvanceDate, LocalDateTime updatedAt) {
    }

    public record CaseResponse(Long id, Long contractId, String contractCode, String contractName, Long statusId,
                               String statusLabel, String statusCategory, String externalNumber,
                               String insurerContact, Long handlerUserId, String handlerName,
                               String insuredName, String insuredDetails,
                               String responsibleName, String responsibleDetails, String incidentDescription,
                               String damageDescription, LocalDate entryDate, LocalDate occurrenceDate,
                               LocalDate prescriptionDate, LocalDate terminationDate, LocalDate nextAdvanceDate,
                               LocalDate deadlineDate, String reference, Long policyBranchId, String policyBranch,
                               Long incidentTypeId, String incidentType, Long incidentCauseId, String incidentCause,
                               Long guaranteeId, String guarantee, String observations,
                               LocalDateTime createdAt, LocalDateTime updatedAt,
                               List<ContributorResponse> contributors,
                               List<TimelineEntryResponse> timeline) {
    }

    public record ContractClaimSummary(Long contractId, String contractName, long totalCases) {
    }

    public record CasePage(List<CaseListItem> content, long totalElements, int totalPages, int size, int number,
                           List<ContractClaimSummary> contractSummaries) {
    }
}
