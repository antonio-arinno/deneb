package com.arinno.deneb.web.contract;

import com.arinno.deneb.claims.application.ClaimManagementService;
import com.arinno.deneb.claims.application.ClaimManagementService.ContractDimensions;
import com.arinno.deneb.claims.application.ClaimManagementService.ContractDimensionConfiguration;
import com.arinno.deneb.claims.application.ClaimManagementService.ContractStatusConfiguration;
import com.arinno.deneb.claims.application.ClaimManagementService.HandlerOption;
import com.arinno.deneb.claims.application.ClaimManagementService.StatusAssignmentInput;
import com.arinno.deneb.claims.domain.InsuranceContract;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.web.contract.ContractManagementContracts.ContractActiveRequest;
import com.arinno.deneb.web.contract.ContractManagementContracts.ContractResponsibleOptionResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.ContractDimensionConfigurationResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.ContractStatusConfigurationResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.ContractStatusResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.DimensionOptionResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.CreateContractRequest;
import com.arinno.deneb.web.contract.ContractManagementContracts.ManagedContractResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.StatusAssignmentRequest;
import com.arinno.deneb.web.contract.ContractManagementContracts.StatusOptionResponse;
import com.arinno.deneb.web.contract.ContractManagementContracts.UpdateContractRequest;
import com.arinno.deneb.web.contract.ContractManagementContracts.UpdateContractStatusesRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/contracts")
public class ContractManagementController {
    private final ClaimManagementService claims;

    public ContractManagementController(ClaimManagementService claims) {
        this.claims = claims;
    }

    @GetMapping("/responsibles")
    @PreAuthorize("hasRole('ADMIN')")
    public List<ContractResponsibleOptionResponse> responsibles(
            @AuthenticationPrincipal AccountPrincipal principal) {
        return claims.handlers(principal.companyId()).stream()
                .map(ContractManagementController::responsibleResponse).toList();
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<ManagedContractResponse> list(@AuthenticationPrincipal AccountPrincipal principal) {
        return claims.contractCatalog(principal.companyId()).stream()
                .map(ContractManagementController::response).toList();
    }

    @GetMapping("/{contractId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ManagedContractResponse get(@AuthenticationPrincipal AccountPrincipal principal,
                                       @PathVariable Long contractId) {
        return response(claims.contractForCompany(principal.companyId(), contractId));
    }

    @GetMapping("/{contractId}/dimensions")
    @PreAuthorize("hasRole('ADMIN')")
    public ContractDimensionConfigurationResponse dimensions(@AuthenticationPrincipal AccountPrincipal principal,
                                                              @PathVariable Long contractId) {
        return dimensionResponse(claims.contractDimensionConfiguration(principal.companyId(), contractId));
    }

    @GetMapping("/{contractId}/statuses")
    @PreAuthorize("hasRole('ADMIN')")
    public ContractStatusConfigurationResponse statuses(@AuthenticationPrincipal AccountPrincipal principal,
                                                        @PathVariable Long contractId) {
        return statusResponse(claims.statusConfiguration(principal.companyId(), contractId));
    }

    @PutMapping("/{contractId}/statuses")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateStatuses(@AuthenticationPrincipal AccountPrincipal principal,
                               @PathVariable Long contractId,
                               @Valid @RequestBody UpdateContractStatusesRequest request) {
        claims.updateContractStatuses(principal.companyId(), contractId, request.statuses().stream()
                .map(ContractManagementController::statusInput).toList());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public ManagedContractResponse create(@AuthenticationPrincipal AccountPrincipal principal,
                                          @Valid @RequestBody CreateContractRequest request) {
        InsuranceContract contract = claims.createContract(principal.companyId(), request.code(),
                request.name(), request.templateContractId(), dimensions(request), statusInputs(request.statuses()),
                request.responsibleUserId());
        return response(contract);
    }

    @PutMapping("/{contractId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ManagedContractResponse update(@AuthenticationPrincipal AccountPrincipal principal,
                                          @PathVariable Long contractId,
                                          @Valid @RequestBody UpdateContractRequest request) {
        return response(claims.updateContract(principal.companyId(), contractId, request.code(), request.name(),
                dimensions(request), statusInputs(request.statuses()), request.responsibleUserId()));
    }

    @PatchMapping("/{contractId}/active")
    @PreAuthorize("hasRole('ADMIN')")
    public ManagedContractResponse setActive(@AuthenticationPrincipal AccountPrincipal principal,
                                             @PathVariable Long contractId,
                                             @Valid @RequestBody ContractActiveRequest request) {
        return response(claims.setContractActive(principal.companyId(), contractId, request.active()));
    }

    private static ManagedContractResponse response(InsuranceContract contract) {
        var responsible = contract.getResponsibleUser();
        return new ManagedContractResponse(contract.getId(), contract.getCode(), contract.getName(),
                contract.isActive(), responsible == null ? null : responsible.getId(),
                responsible == null ? null : responsible.getFirstName() + " " + responsible.getLastName(),
                responsible != null && responsible.isEnabled());
    }

    private static ContractResponsibleOptionResponse responsibleResponse(HandlerOption option) {
        return new ContractResponsibleOptionResponse(option.id(), option.displayName());
    }

    private static ContractDimensions dimensions(CreateContractRequest request) {
        return new ContractDimensions(request.policyBranches(), request.incidentTypes(),
                request.incidentCauses(), request.guarantees());
    }

    private static ContractDimensions dimensions(UpdateContractRequest request) {
        return new ContractDimensions(request.policyBranches(), request.incidentTypes(),
                request.incidentCauses(), request.guarantees());
    }

    private static ContractDimensionConfigurationResponse dimensionResponse(ContractDimensionConfiguration config) {
        return new ContractDimensionConfigurationResponse(
                config.policyBranches().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                config.incidentTypes().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                config.incidentCauses().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                config.guarantees().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList());
    }

    private static ContractStatusConfigurationResponse statusResponse(ContractStatusConfiguration config) {
        return new ContractStatusConfigurationResponse(
                config.catalog().stream().map(option -> new StatusOptionResponse(option.id(),
                        option.label(), option.category())).toList(),
                config.assigned().stream().map(status -> new ContractStatusResponse(status.id(),
                        status.statusOptionId(), status.label(), status.category(),
                        status.sortOrder(), status.initial())).toList());
    }

    private static StatusAssignmentInput statusInput(StatusAssignmentRequest request) {
        return new StatusAssignmentInput(request.statusOptionId(), request.label(),
                request.category(), request.sortOrder(), request.initial(), request.renameShared());
    }

    private static List<StatusAssignmentInput> statusInputs(List<StatusAssignmentRequest> statuses) {
        return statuses == null ? null : statuses.stream()
                .map(ContractManagementController::statusInput).toList();
    }
}
