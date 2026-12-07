package com.arinno.deneb.web.claims;

import com.arinno.deneb.claims.application.ClaimManagementService;
import com.arinno.deneb.claims.application.ClaimManagementService.ContractSummary;
import com.arinno.deneb.claims.application.ClaimManagementService.HandlerOption;
import com.arinno.deneb.claims.application.ClaimManagementService.ContributorOption;
import com.arinno.deneb.claims.application.ClaimManagementService.ClassificationOptions;
import com.arinno.deneb.claims.domain.ClaimCase;
import com.arinno.deneb.claims.domain.ClaimTimelineEntry;
import com.arinno.deneb.claims.domain.ContractStatus;
import com.arinno.deneb.claims.domain.InsuranceContract;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.web.contract.ClaimContracts.AgendaRequest;
import com.arinno.deneb.web.contract.ClaimContracts.CaseListItem;
import com.arinno.deneb.web.contract.ClaimContracts.CasePage;
import com.arinno.deneb.web.contract.ClaimContracts.CaseResponse;
import com.arinno.deneb.web.contract.ClaimContracts.ContractClaimSummary;
import com.arinno.deneb.web.contract.ClaimContracts.ContractResponse;
import com.arinno.deneb.web.contract.ClaimContracts.ContributorResponse;
import com.arinno.deneb.web.contract.ClaimContracts.DimensionOptionResponse;
import com.arinno.deneb.web.contract.ClaimContracts.ClassificationOptionsResponse;
import com.arinno.deneb.web.contract.ClaimContracts.CreateCaseRequest;
import com.arinno.deneb.web.contract.ClaimContracts.HandlerResponse;
import com.arinno.deneb.web.contract.ClaimContracts.NoteRequest;
import com.arinno.deneb.web.contract.ClaimContracts.StatusRequest;
import com.arinno.deneb.web.contract.ClaimContracts.StatusResponse;
import com.arinno.deneb.web.contract.ClaimContracts.TimelineEntryResponse;
import com.arinno.deneb.web.contract.ClaimContracts.UpdateCaseRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/claims")
public class ClaimController {
    private final ClaimManagementService claims;

    public ClaimController(ClaimManagementService claims) {
        this.claims = claims;
    }

    @GetMapping("/contracts")
    public List<ContractResponse> contracts(@AuthenticationPrincipal AccountPrincipal principal,
                                            @RequestParam(defaultValue = "false") boolean includeInactive) {
        List<InsuranceContract> contractList = includeInactive
                ? claims.contractCatalog(principal.companyId())
                : claims.contracts(principal.companyId());
        return contractList.stream()
                .map(ClaimController::contractResponse).toList();
    }

    @GetMapping("/handlers")
    public List<HandlerResponse> handlers(@AuthenticationPrincipal AccountPrincipal principal) {
        return claims.handlers(principal.companyId()).stream()
                .map(ClaimController::handlerResponse).toList();
    }

    @GetMapping("/contracts/{contractId}/statuses")
    public List<StatusResponse> statuses(@AuthenticationPrincipal AccountPrincipal principal,
                                         @PathVariable Long contractId) {
        return claims.statuses(principal.companyId(), contractId).stream()
                .map(ClaimController::statusResponse).toList();
    }

    @GetMapping("/contracts/{contractId}/dimensions")
    public ClassificationOptionsResponse dimensions(@AuthenticationPrincipal AccountPrincipal principal,
                                                     @PathVariable Long contractId) {
        return dimensionResponse(claims.classificationOptions(principal.companyId(), contractId));
    }

    @GetMapping
    public CasePage list(@AuthenticationPrincipal AccountPrincipal principal,
                         @RequestParam(required = false) Long contractId,
                         @RequestParam(required = false) List<String> categories,
                         @RequestParam(required = false) String number,
                         @RequestParam(defaultValue = "0") @Min(0) int page,
                         @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        boolean includeAll = principal.authorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);
        Page<ClaimCase> result = claims.search(principal.companyId(), principal.userId(), includeAll,
                contractId, categories, number,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id"))));
        Map<Long, InsuranceContract> contractById = new HashMap<>();
        claims.contractCatalog(principal.companyId()).forEach(contract -> contractById.put(contract.getId(), contract));
        Map<Long, ContractStatus> statusById = new HashMap<>();
        result.getContent().stream().map(ClaimCase::getContractId).distinct()
                .forEach(id -> claims.statuses(principal.companyId(), id)
                        .forEach(status -> statusById.put(status.getId(), status)));
        List<ContractClaimSummary> contractSummaries =
                claims.summarize(principal.companyId(), principal.userId(), includeAll, contractId, categories, number)
                        .stream()
                        .map(summary -> new ContractClaimSummary(
                                summary.contractId(), summary.contractName(), summary.totalCases()))
                        .toList();
        return new CasePage(result.getContent().stream()
                .map(item -> listItem(item, requiredStatus(statusById, item.getStatusId()),
                        requiredContract(contractById, item.getContractId())))
                .toList(), result.getTotalElements(), result.getTotalPages(), result.getSize(), result.getNumber(),
                contractSummaries);
    }

    @GetMapping("/{caseId}")
    public CaseResponse get(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable Long caseId) {
        return caseResponse(principal.companyId(), caseId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CaseResponse create(@AuthenticationPrincipal AccountPrincipal principal,
                               @Valid @RequestBody CreateCaseRequest request) {
        ClaimCase claimCase = claims.create(principal.companyId(), principal.userId(), request.contractId(),
                request.statusId(), request.externalNumber(), request.fields());
        return response(principal.companyId(), claimCase, List.of());
    }

    @PutMapping("/{caseId}")
    public CaseResponse update(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable Long caseId,
                               @Valid @RequestBody UpdateCaseRequest request) {
        ClaimCase claimCase = claims.update(principal.companyId(), principal.userId(), caseId, request.fields());
        return caseResponse(principal.companyId(), claimCase.getId());
    }

    @PostMapping("/{caseId}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public TimelineEntryResponse addNote(@AuthenticationPrincipal AccountPrincipal principal,
                                         @PathVariable Long caseId, @Valid @RequestBody NoteRequest request) {
        ClaimCase claimCase = claims.get(principal.companyId(), caseId);
        return timelineResponse(claimCase.getContractId(),
                claims.addNote(principal.companyId(), principal.userId(), caseId, request.text()));
    }

    @PostMapping("/{caseId}/agenda")
    @ResponseStatus(HttpStatus.CREATED)
    public TimelineEntryResponse addAgenda(@AuthenticationPrincipal AccountPrincipal principal,
                                           @PathVariable Long caseId, @Valid @RequestBody AgendaRequest request) {
        ClaimCase claimCase = claims.get(principal.companyId(), caseId);
        return timelineResponse(claimCase.getContractId(), claims.addAgenda(principal.companyId(),
                principal.userId(), caseId, request.code(), request.text(), request.scheduledDate()));
    }

    @PutMapping("/{caseId}/status")
    public CaseResponse changeStatus(@AuthenticationPrincipal AccountPrincipal principal,
                                     @PathVariable Long caseId, @Valid @RequestBody StatusRequest request) {
        ClaimCase claimCase = claims.changeStatus(principal.companyId(), principal.userId(), caseId, request.statusId());
        return caseResponse(principal.companyId(), claimCase.getId());
    }

    private CaseResponse caseResponse(Long companyId, Long caseId) {
        ClaimCase claimCase = claims.get(companyId, caseId);
        Long contractId = claimCase.getContractId();
        List<TimelineEntryResponse> entries = claims.timeline(companyId, caseId).stream()
                .map(entry -> timelineResponse(contractId, entry)).toList();
        return response(companyId, claimCase, entries);
    }

    private CaseResponse response(Long companyId, ClaimCase claimCase, List<TimelineEntryResponse> entries) {
        ContractStatus status = requireStatus(claimCase.getContractId(), claimCase.getStatusId());
        InsuranceContract contract = requireContract(companyId, claimCase.getContractId());
        ClassificationOptions options = claims.classificationOptions(companyId, claimCase.getContractId());
        return new CaseResponse(claimCase.getId(), contract.getId(), contract.getCode(), contract.getName(), status.getId(),
                status.getLabel(), status.getCommonCategory(), claimCase.getExternalNumber(),
                claimCase.getInsurerContact(), claimCase.getHandlerUserId(),
                claims.handlerName(companyId, claimCase.getHandlerUserId()), claimCase.getInsuredName(),
                claimCase.getInsuredDetails(), claimCase.getResponsibleName(), claimCase.getResponsibleDetails(),
                claimCase.getIncidentDescription(), claimCase.getDamageDescription(), claimCase.getEntryDate(),
                claimCase.getOccurrenceDate(), claimCase.getPrescriptionDate(), claimCase.getTerminationDate(),
                claimCase.getNextAdvanceDate(), claimCase.getDeadlineDate(), claimCase.getReference(),
                claimCase.getPolicyBranchId(), dimensionLabel(options.policyBranches(), claimCase.getPolicyBranchId()),
                claimCase.getIncidentTypeId(), dimensionLabel(options.incidentTypes(), claimCase.getIncidentTypeId()),
                claimCase.getIncidentCauseId(), dimensionLabel(options.incidentCauses(), claimCase.getIncidentCauseId()),
                claimCase.getGuaranteeId(), dimensionLabel(options.guarantees(), claimCase.getGuaranteeId()),
                claimCase.getObservations(), claimCase.getCreatedAt(),
                claimCase.getUpdatedAt(), claims.contributors(companyId, claimCase.getId()).stream()
                        .map(ClaimController::contributorResponse).toList(), entries);
    }

    private TimelineEntryResponse timelineResponse(Long contractId, ClaimTimelineEntry entry) {
        String previousLabel = entry.getPreviousStatusId() == null ? null
                : statusLabel(contractId, entry.getPreviousStatusId());
        String nextLabel = entry.getNewStatusId() == null ? null
                : statusLabel(contractId, entry.getNewStatusId());
        return new TimelineEntryResponse(entry.getId(), entry.getKind(), entry.getText(), entry.getCode(),
                entry.getScheduledDate(), entry.getPreviousStatusId(), previousLabel,
                entry.getNewStatusId(), nextLabel, entry.getActorUserId(), entry.getCreatedAt());
    }

    private String statusLabel(Long contractId, Long statusId) {
        return claims.statusForContract(contractId, statusId).getLabel();
    }

    private ContractStatus requireStatus(Long contractId, Long statusId) {
        return claims.statusForContract(contractId, statusId);
    }

    private InsuranceContract requireContract(Long companyId, Long contractId) {
        return claims.contractForCompany(companyId, contractId);
    }

    private static ContractResponse contractResponse(InsuranceContract contract) {
        return new ContractResponse(contract.getId(), contract.getCode(), contract.getName(), contract.isActive());
    }

    private static HandlerResponse handlerResponse(HandlerOption handler) {
        return new HandlerResponse(handler.id(), handler.displayName());
    }

    private static ContributorResponse contributorResponse(ContributorOption contributor) {
        return new ContributorResponse(contributor.id(), contributor.displayName(), contributor.active());
    }

    private static String dimensionLabel(List<com.arinno.deneb.claims.persistence.ContractDimensionCatalog.DimensionOption> options,
                                         Long id) {
        if (id == null) return null;
        return options.stream().filter(option -> option.id().equals(id)).map(option -> option.label())
                .findFirst().orElseThrow(() ->
                        new IllegalStateException("Claim dimension is not associated with its contract"));
    }

    private static ClassificationOptionsResponse dimensionResponse(ClassificationOptions options) {
        return new ClassificationOptionsResponse(
                options.policyBranches().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                options.incidentTypes().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                options.incidentCauses().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList(),
                options.guarantees().stream()
                        .map(option -> new DimensionOptionResponse(option.id(), option.label())).toList());
    }

    private static StatusResponse statusResponse(ContractStatus status) {
        return new StatusResponse(status.getId(), status.getLabel(),
                status.getCommonCategory(), status.getSortOrder(), status.isInitialStatus());
    }

    private static CaseListItem listItem(ClaimCase item, ContractStatus status, InsuranceContract contract) {
        return new CaseListItem(item.getId(), item.getContractId(), contract.getName(), item.getExternalNumber(),
                item.getInsuredName(), item.getStatusId(), status.getLabel(), status.getCommonCategory(),
                item.getNextAdvanceDate(), item.getUpdatedAt());
    }

    private static ContractStatus requiredStatus(Map<Long, ContractStatus> statuses, Long statusId) {
        ContractStatus status = statuses.get(statusId);
        if (status == null) throw new IllegalStateException("Status is missing for an expediente");
        return status;
    }

    private static InsuranceContract requiredContract(Map<Long, InsuranceContract> contracts, Long contractId) {
        InsuranceContract contract = contracts.get(contractId);
        if (contract == null) throw new IllegalStateException("Contract is missing for an expediente");
        return contract;
    }
}
