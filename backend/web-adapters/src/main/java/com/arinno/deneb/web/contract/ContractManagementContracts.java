package com.arinno.deneb.web.contract;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class ContractManagementContracts {
    private ContractManagementContracts() {
    }

    public record CreateContractRequest(
            @NotBlank @Size(max = 30) @Pattern(regexp = "[A-Za-z0-9][A-Za-z0-9_-]*") String code,
            @NotBlank @Size(max = 100) String name,
            @NotNull Long templateContractId,
            List<String> policyBranches,
            List<String> incidentTypes,
            List<String> incidentCauses,
            List<String> guarantees,
            Long responsibleUserId,
            List<StatusAssignmentRequest> statuses) {
    }

    public record UpdateContractRequest(
            @NotBlank @Size(max = 30) @Pattern(regexp = "[A-Za-z0-9][A-Za-z0-9_-]*") String code,
            @NotBlank @Size(max = 100) String name,
            List<String> policyBranches,
            List<String> incidentTypes,
            List<String> incidentCauses,
            List<String> guarantees,
            Long responsibleUserId,
            List<StatusAssignmentRequest> statuses) {
    }

    public record DimensionOptionResponse(Long id, String label) {
    }

    public record ContractResponsibleOptionResponse(Long id, String displayName) {
    }

    public record ContractDimensionConfigurationResponse(List<DimensionOptionResponse> policyBranches,
                                                         List<DimensionOptionResponse> incidentTypes,
                                                         List<DimensionOptionResponse> incidentCauses,
                                                         List<DimensionOptionResponse> guarantees) {
    }

    public record StatusOptionResponse(Long id, String label, String category) {
    }

    public record ContractStatusResponse(Long id, Long statusOptionId, String label,
                                         String category, int sortOrder, boolean initial) {
    }

    public record ContractStatusConfigurationResponse(List<StatusOptionResponse> catalog,
                                                       List<ContractStatusResponse> assigned) {
    }

    public record StatusAssignmentRequest(Long statusOptionId, String label, String category,
                                          int sortOrder, boolean initial, boolean renameShared) {
    }

    public record UpdateContractStatusesRequest(@NotNull @Size(min = 1, max = 100)
                                                List<StatusAssignmentRequest> statuses) {
    }

    public record ContractActiveRequest(@NotNull Boolean active) {
    }

    public record ManagedContractResponse(Long id, String code, String name, boolean active,
                                          Long responsibleUserId, String responsibleUserName,
                                          boolean responsibleUserActive) {
    }
}
