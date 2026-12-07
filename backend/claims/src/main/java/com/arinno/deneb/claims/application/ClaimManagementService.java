package com.arinno.deneb.claims.application;

import com.arinno.deneb.claims.domain.ClaimCase;
import com.arinno.deneb.claims.domain.ClaimDimension;
import com.arinno.deneb.claims.domain.ClaimTimelineEntry;
import com.arinno.deneb.claims.domain.ClaimStatusOption;
import com.arinno.deneb.claims.domain.ContractStatus;
import com.arinno.deneb.claims.domain.InsuranceContract;
import com.arinno.deneb.claims.persistence.ClaimCaseRepository;
import com.arinno.deneb.claims.persistence.ClaimTimelineRepository;
import com.arinno.deneb.claims.persistence.ClaimStatusOptionRepository;
import com.arinno.deneb.claims.persistence.ContractStatusRepository;
import com.arinno.deneb.claims.persistence.ContractDimensionCatalog;
import com.arinno.deneb.claims.persistence.ContractDimensionCatalog.DimensionOption;
import com.arinno.deneb.claims.persistence.InsuranceContractRepository;
import com.arinno.deneb.organization.domain.UserAccount;
import com.arinno.deneb.organization.persistence.UserAccountRepository;
import com.arinno.deneb.shared.error.ApiException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClaimManagementService {
    private static final int BAD_REQUEST = 400;
    private static final int NOT_FOUND = 404;
    private static final int CONFLICT = 409;
    private static final Set<String> BOOTSTRAPPED_CONTRACT_CODES =
            Set.of("HELVETIA", "MURIMAR", "OCCIDENT");
    private final InsuranceContractRepository contracts;
    private final ContractStatusRepository statuses;
    private final ClaimCaseRepository cases;
    private final ClaimTimelineRepository timeline;
    private final UserAccountRepository users;
    private final ContractDimensionCatalog dimensions;
    private final ClaimStatusOptionRepository statusOptions;

    public ClaimManagementService(InsuranceContractRepository contracts, ContractStatusRepository statuses,
                                  ClaimCaseRepository cases, ClaimTimelineRepository timeline,
                                  UserAccountRepository users, ContractDimensionCatalog dimensions,
                                  ClaimStatusOptionRepository statusOptions) {
        this.contracts = contracts;
        this.statuses = statuses;
        this.cases = cases;
        this.timeline = timeline;
        this.users = users;
        this.dimensions = dimensions;
        this.statusOptions = statusOptions;
    }

    @Transactional(readOnly = true)
    public List<InsuranceContract> contracts(Long companyId) {
        return contracts.findAllByCompanyIdAndActiveTrueOrderByName(companyId);
    }

    @Transactional(readOnly = true)
    public List<InsuranceContract> contractCatalog(Long companyId) {
        return contracts.findAllByCompanyIdOrderByName(companyId);
    }

    @Transactional
    public InsuranceContract createContract(Long companyId, String code, String name, Long templateContractId,
                                            ContractDimensions contractDimensions,
                                            List<StatusAssignmentInput> requestedStatuses,
                                            Long responsibleUserId) {
        String normalizedCode = normalizeContractCode(code);
        ensureContractCodeAvailable(companyId, normalizedCode);
        InsuranceContract template = requireContract(companyId, templateContractId);
        InsuranceContract contract = contracts.save(new InsuranceContract(companyId, normalizedCode, name.trim()));
        contract.setResponsibleUser(validateContractResponsible(companyId, responsibleUserId, null));
        List<ContractStatus> templateStatuses = statuses
                .findAllByContractIdAndEnabledTrueOrderBySortOrder(template.getId());
        if (templateStatuses.isEmpty()) {
            throw new IllegalStateException("The selected contract has no statuses to copy");
        }
        statuses.saveAll(templateStatuses.stream()
                .map(status -> new ContractStatus(companyId, contract.getId(), status.getOption(),
                        status.getSortOrder(), status.isInitialStatus()))
                .toList());
        replaceContractDimensions(companyId, contract.getId(), contractDimensions);
        if (requestedStatuses != null) updateContractStatuses(companyId, contract.getId(), requestedStatuses);
        return contract;
    }

    @Transactional
    public InsuranceContract updateContract(Long companyId, Long contractId, String code, String name,
                                            ContractDimensions contractDimensions,
                                            List<StatusAssignmentInput> requestedStatuses,
                                            Long responsibleUserId) {
        InsuranceContract contract = requireContractIncludingInactive(companyId, contractId);
        String normalizedCode = normalizeContractCode(code);
        if (!contract.getCode().equals(normalizedCode)
                && BOOTSTRAPPED_CONTRACT_CODES.contains(contract.getCode())) {
            throw new ApiException(BAD_REQUEST, "El código de una aseguradora inicial no se puede modificar");
        }
        ensureContractCodeAvailable(companyId, normalizedCode, contractId);
        Long previousResponsibleId = contract.getResponsibleUser() == null
                ? null : contract.getResponsibleUser().getId();
        contract.update(normalizedCode, name.trim(),
                validateContractResponsible(companyId, responsibleUserId, previousResponsibleId));
        replaceContractDimensions(companyId, contractId, contractDimensions);
        if (requestedStatuses != null) updateContractStatuses(companyId, contractId, requestedStatuses);
        return contract;
    }

    @Transactional(readOnly = true)
    public ContractDimensionConfiguration contractDimensionConfiguration(Long companyId, Long contractId) {
        requireContractIncludingInactive(companyId, contractId);
        return new ContractDimensionConfiguration(
                dimensions.options(companyId, contractId, ClaimDimension.POLICY_BRANCH),
                dimensions.options(companyId, contractId, ClaimDimension.INCIDENT_TYPE),
                dimensions.options(companyId, contractId, ClaimDimension.INCIDENT_CAUSE),
                dimensions.options(companyId, contractId, ClaimDimension.GUARANTEE));
    }

    @Transactional(readOnly = true)
    public ClassificationOptions classificationOptions(Long companyId, Long contractId) {
        requireContractIncludingInactive(companyId, contractId);
        return new ClassificationOptions(
                dimensions.options(companyId, contractId, ClaimDimension.POLICY_BRANCH),
                dimensions.options(companyId, contractId, ClaimDimension.INCIDENT_TYPE),
                dimensions.options(companyId, contractId, ClaimDimension.INCIDENT_CAUSE),
                dimensions.options(companyId, contractId, ClaimDimension.GUARANTEE));
    }

    @Transactional
    public InsuranceContract setContractActive(Long companyId, Long contractId, boolean active) {
        InsuranceContract contract = requireContractIncludingInactive(companyId, contractId);
        contract.setActive(active);
        return contract;
    }

    @Transactional(readOnly = true)
    public List<HandlerOption> handlers(Long companyId) {
        return users.findAllByCompanyIdAndEnabledTrueOrderByFirstNameAscLastNameAscIdAsc(companyId).stream()
                .map(user -> new HandlerOption(user.getId(), user.getFirstName() + " " + user.getLastName()))
                .toList();
    }

    private UserAccount validateContractResponsible(Long companyId, Long requestedUserId, Long previousUserId) {
        if (requestedUserId == null) return null;
        UserAccount user = users.findByIdAndCompanyId(requestedUserId, companyId)
                .orElseThrow(() -> new ApiException(BAD_REQUEST,
                        "El responsable debe pertenecer a esta organización"));
        if (!user.isEnabled() && !requestedUserId.equals(previousUserId)) {
            throw new ApiException(BAD_REQUEST, "El responsable debe ser un usuario activo");
        }
        return user;
    }

    @Transactional(readOnly = true)
    public String handlerName(Long companyId, Long userId) {
        if (userId == null) return null;
        UserAccount user = users.findByIdAndCompanyId(userId, companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Tramitador not found"));
        return user.getFirstName() + " " + user.getLastName();
    }

    @Transactional(readOnly = true)
    public List<ContributorOption> contributors(Long companyId, Long caseId) {
        return requireCase(companyId, caseId).getContributors().stream()
                .map(user -> new ContributorOption(user.getId(),
                        user.getFirstName() + " " + user.getLastName(), user.isEnabled()))
                .sorted(Comparator.comparing(ContributorOption::displayName))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ContractStatus> statuses(Long companyId, Long contractId) {
        requireContractIncludingInactive(companyId, contractId);
        return statuses.findAllByContractIdAndEnabledTrueOrderBySortOrder(contractId);
    }

    @Transactional(readOnly = true)
    public ContractStatus statusForContract(Long contractId, Long statusId) {
        return statuses.findByIdAndContractId(statusId, contractId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Contract status not found"));
    }

    @Transactional(readOnly = true)
    public ContractStatusConfiguration statusConfiguration(Long companyId, Long contractId) {
        requireContractIncludingInactive(companyId, contractId);
        List<StatusOption> catalog = statusOptions.findAllByCompanyIdOrderByLabelAscIdAsc(companyId).stream()
                .map(option -> new StatusOption(option.getId(), option.getLabel(),
                        option.getCommonCategory()))
                .toList();
        List<ContractStatusDetails> assigned = statuses
                .findAllByContractIdAndEnabledTrueOrderBySortOrder(contractId).stream()
                .map(ClaimManagementService::statusDetails)
                .toList();
        return new ContractStatusConfiguration(catalog, assigned);
    }

    @Transactional
    public void updateContractStatuses(Long companyId, Long contractId, List<StatusAssignmentInput> requested) {
        requireContractIncludingInactive(companyId, contractId);
        if (requested == null || requested.isEmpty() || requested.size() > 100) {
            throw new ApiException(BAD_REQUEST, "El contrato debe tener entre 1 y 100 estados");
        }
        long initialCount = requested.stream().filter(StatusAssignmentInput::initial).count();
        if (initialCount != 1) {
            throw new ApiException(BAD_REQUEST, "Debe haber exactamente un estado inicial");
        }
        List<ContractStatus> current = statuses.findAllByContractIdOrderBySortOrder(contractId);
        var currentByOptionId = current.stream().collect(
                java.util.stream.Collectors.toMap(ContractStatus::getStatusOptionId, status -> status));
        Set<Long> retainedOptionIds = new HashSet<>();
        Set<Long> optionsToCleanUp = new HashSet<>();
        Set<Integer> sortOrders = new HashSet<>();

        for (StatusAssignmentInput input : requested) {
            validateStatusInput(input, sortOrders);
            ClaimStatusOption option;
            if (input.statusOptionId() == null) {
                option = createStatusOption(companyId, input.label(), input.category());
            } else {
                option = statusOptions.findByIdAndCompanyId(input.statusOptionId(), companyId)
                        .orElseThrow(() -> new ApiException(BAD_REQUEST,
                                "El estado seleccionado no pertenece a esta organización"));
                if (!option.getLabel().equals(input.label().trim())) {
                    if (input.renameShared()) {
                        option.rename(input.label().trim());
                    } else {
                        option = createStatusOption(companyId, input.label(), option.getCommonCategory());
                        if (!option.getId().equals(input.statusOptionId())) {
                            optionsToCleanUp.add(input.statusOptionId());
                        }
                    }
                }
            }
            if (!retainedOptionIds.add(option.getId())) {
                throw new ApiException(BAD_REQUEST, "No se puede asociar dos veces el mismo estado");
            }
            ContractStatus assignment = currentByOptionId.get(option.getId());
            if (assignment == null) {
                assignment = new ContractStatus(companyId, contractId, option,
                        input.sortOrder(), input.initial());
                statuses.save(assignment);
            } else {
                assignment.configure(input.sortOrder(), input.initial(), true);
            }
        }

        for (ContractStatus assignment : current) {
            if (retainedOptionIds.contains(assignment.getStatusOptionId())) continue;
            if (cases.existsByContractIdAndStatusId(contractId, assignment.getId())) {
                throw new ApiException(CONFLICT,
                        "No se puede quitar un estado que todavía usan expedientes. Cambia primero su estado.");
            }
            if (timeline.existsByPreviousStatusIdOrNewStatusId(assignment.getId(), assignment.getId())) {
                assignment.configure(assignment.getSortOrder(), false, false);
            } else {
                statuses.delete(assignment);
            }
        }

        if (!optionsToCleanUp.isEmpty()) {
            statuses.flush();
            for (Long statusOptionId : optionsToCleanUp) {
                if (!statuses.existsByOption_Id(statusOptionId)) {
                    statusOptions.deleteById(statusOptionId);
                }
            }
        }
    }

    private void validateStatusInput(StatusAssignmentInput input, Set<Integer> sortOrders) {
        if (input == null || input.label() == null || input.label().isBlank()
                || input.label().trim().length() > 120) {
            throw new ApiException(BAD_REQUEST, "El nombre del estado es obligatorio y no puede superar 120 caracteres");
        }
        if (input.sortOrder() < 1 || !sortOrders.add(input.sortOrder())) {
            throw new ApiException(BAD_REQUEST, "El orden de los estados debe ser único y mayor que cero");
        }
        if (input.statusOptionId() == null) {
            if (input.category() == null || !input.category().matches("[A-Z][A-Z0-9_]{0,29}")) {
                throw new ApiException(BAD_REQUEST, "Selecciona una categoría de estado válida");
            }
        }
    }

    private ClaimStatusOption createStatusOption(Long companyId, String label, String category) {
        return statusOptions.save(new ClaimStatusOption(companyId, label.trim(), category));
    }

    private static ContractStatusDetails statusDetails(ContractStatus status) {
        return new ContractStatusDetails(status.getId(), status.getStatusOptionId(),
                status.getLabel(), status.getCommonCategory(), status.getSortOrder(), status.isInitialStatus());
    }

    @Transactional(readOnly = true)
    public InsuranceContract contractForCompany(Long companyId, Long contractId) {
        return requireContractIncludingInactive(companyId, contractId);
    }

    @Transactional(readOnly = true)
    public Page<ClaimCase> search(Long companyId, Long contributorUserId, boolean includeAll,
                                  Long contractId, List<String> categories, String number, Pageable pageable) {
        if (contractId != null) {
            requireContractIncludingInactive(companyId, contractId);
        }
        String normalizedNumber = number == null || number.isBlank() ? null : number.trim();
        List<String> selectedCategories = categories == null ? List.of() : categories.stream().distinct().toList();
        return cases.search(companyId, contributorUserId, includeAll, contractId, !selectedCategories.isEmpty(),
                selectedCategories.isEmpty() ? List.of("") : selectedCategories, normalizedNumber, pageable);
    }

    @Transactional(readOnly = true)
    public List<ContractSummary> summarize(Long companyId, Long contributorUserId, boolean includeAll,
                                           Long contractId, List<String> categories, String number) {
        String normalizedNumber = number == null || number.isBlank() ? null : number.trim();
        List<String> selectedCategories = categories == null ? List.of() : categories.stream().distinct().toList();
        Map<Long, String> contractNames = contracts.findAllByCompanyIdOrderByName(companyId).stream()
                .collect(Collectors.toMap(InsuranceContract::getId, InsuranceContract::getName));
        Map<Long, Long> countsByContract = cases.summarize(
                        companyId, contributorUserId, includeAll, contractId, !selectedCategories.isEmpty(),
                        selectedCategories.isEmpty() ? List.of("") : selectedCategories, normalizedNumber).stream()
                .collect(Collectors.groupingBy(ClaimCaseRepository.ContractClaimCount::getContractId,
                        Collectors.summingLong(ClaimCaseRepository.ContractClaimCount::getCaseCount)));
        return countsByContract.entrySet().stream()
                .map(entry -> {
                    String contractName = contractNames.get(entry.getKey());
                    if (contractName == null) {
                        throw new IllegalStateException("Claim contract is missing from its company catalog");
                    }
                    return new ContractSummary(entry.getKey(), contractName, entry.getValue());
                })
                .sorted(Comparator.comparing(ContractSummary::contractName))
                .toList();
    }

    @Transactional(readOnly = true)
    public ClaimCase get(Long companyId, Long caseId) {
        return requireCase(companyId, caseId);
    }

    @Transactional(readOnly = true)
    public List<ClaimTimelineEntry> timeline(Long companyId, Long caseId) {
        ClaimCase claimCase = requireCase(companyId, caseId);
        return timeline.findAllByCaseIdOrderByCreatedAtDescIdDesc(claimCase.getId());
    }

    @Transactional
    public ClaimCase create(Long companyId, Long actorId, Long contractId, Long statusId, String externalNumber,
                            CaseFields fields) {
        InsuranceContract contract = requireContract(companyId, contractId);
        ContractStatus status = statusId == null
                ? statuses.findFirstByContractIdAndInitialStatusTrueAndEnabledTrue(contract.getId())
                        .orElseThrow(() -> new IllegalStateException("Initial contract status is missing"))
                : statuses.findByIdAndContractIdAndEnabledTrue(statusId, contract.getId())
                        .orElseThrow(() -> new ApiException(BAD_REQUEST,
                                "Status does not belong to the selected contract"));
        String normalizedNumber = externalNumber.trim().toUpperCase(java.util.Locale.ROOT);
        if (cases.existsByCompanyIdAndContractIdAndExternalNumber(companyId, contractId, normalizedNumber)) {
            throw new ApiException(CONFLICT,
                    "An expediente with this number already exists for the selected contract");
        }
        ClaimCase claimCase = new ClaimCase(companyId, contractId, status.getId(), normalizedNumber, actorId);
        updateFields(claimCase, companyId, fields, actorId);
        return cases.save(claimCase);
    }

    @Transactional
    public ClaimCase update(Long companyId, Long actorId, Long caseId, CaseFields fields) {
        ClaimCase claimCase = requireCase(companyId, caseId);
        updateFields(claimCase, companyId, fields, actorId);
        return claimCase;
    }

    @Transactional
    public ClaimTimelineEntry addNote(Long companyId, Long actorId, Long caseId, String text) {
        ClaimCase claimCase = requireCase(companyId, caseId);
        return timeline.save(ClaimTimelineEntry.note(claimCase.getId(), text.trim(), actorId));
    }

    @Transactional
    public ClaimTimelineEntry addAgenda(Long companyId, Long actorId, Long caseId, String code,
                                        String text, LocalDate scheduledDate) {
        ClaimCase claimCase = requireCase(companyId, caseId);
        return timeline.save(ClaimTimelineEntry.agenda(claimCase.getId(),
                code == null || code.isBlank() ? null : code.trim(), text.trim(), scheduledDate, actorId));
    }

    @Transactional
    public ClaimCase changeStatus(Long companyId, Long actorId, Long caseId, Long statusId) {
        ClaimCase claimCase = requireCase(companyId, caseId);
        ContractStatus next = statuses.findByIdAndContractIdAndEnabledTrue(statusId, claimCase.getContractId())
                .orElseThrow(() -> new ApiException(BAD_REQUEST,
                        "Status does not belong to the expediente contract"));
        Long previousId = claimCase.getStatusId();
        if (!previousId.equals(next.getId())) {
            claimCase.changeStatus(next.getId(), actorId);
            timeline.save(ClaimTimelineEntry.statusChange(claimCase.getId(), previousId, next.getId(), actorId));
        }
        return claimCase;
    }

    private void updateFields(ClaimCase claimCase, Long companyId, CaseFields fields, Long actorId) {
        Long handlerUserId = validateHandler(companyId, fields.handlerUserId(), claimCase.getHandlerUserId());
        List<UserAccount> contributors = validateContributors(
                companyId, fields.contributorUserIds(), claimCase.getContributors(), actorId, claimCase.getId() == null);
        validateClaimDimensions(claimCase.getContractId(), companyId, fields);
        claimCase.update(trim(fields.insurerContact()), handlerUserId,
                trim(fields.insuredName()), trim(fields.insuredDetails()),
                trim(fields.responsibleName()), trim(fields.responsibleDetails()),
                trim(fields.incidentDescription()), trim(fields.damageDescription()),
                fields.entryDate(), fields.occurrenceDate(), fields.prescriptionDate(),
                fields.terminationDate(), fields.nextAdvanceDate(), fields.deadlineDate(),
                trim(fields.reference()), fields.policyBranchId(),
                fields.incidentTypeId(), fields.incidentCauseId(), fields.guaranteeId(),
                trim(fields.observations()), actorId);
        claimCase.setContributors(contributors);
    }

    private void validateClaimDimensions(Long contractId, Long companyId, CaseFields fields) {
        dimensions.validateOption(companyId, contractId, ClaimDimension.POLICY_BRANCH, fields.policyBranchId());
        dimensions.validateOption(companyId, contractId, ClaimDimension.INCIDENT_TYPE, fields.incidentTypeId());
        dimensions.validateOption(companyId, contractId, ClaimDimension.INCIDENT_CAUSE, fields.incidentCauseId());
        dimensions.validateOption(companyId, contractId, ClaimDimension.GUARANTEE, fields.guaranteeId());
    }

    private void replaceContractDimensions(Long companyId, Long contractId, ContractDimensions requested) {
        if (requested == null) return;
        if (requested.policyBranches() != null) {
            dimensions.replace(companyId, contractId, ClaimDimension.POLICY_BRANCH, requested.policyBranches());
        }
        if (requested.incidentTypes() != null) {
            dimensions.replace(companyId, contractId, ClaimDimension.INCIDENT_TYPE, requested.incidentTypes());
        }
        if (requested.incidentCauses() != null) {
            dimensions.replace(companyId, contractId, ClaimDimension.INCIDENT_CAUSE, requested.incidentCauses());
        }
        if (requested.guarantees() != null) {
            dimensions.replace(companyId, contractId, ClaimDimension.GUARANTEE, requested.guarantees());
        }
    }

    private List<UserAccount> validateContributors(Long companyId, List<Long> requestedIds,
                                                   List<UserAccount> previous, Long actorId, boolean creating) {
        if (requestedIds == null && !creating) return previous;
        List<Long> ids = requestedIds == null ? List.of(actorId) : requestedIds;
        if (ids.isEmpty() && creating) ids = List.of(actorId);
        if (ids.isEmpty()) {
            throw new ApiException(BAD_REQUEST, "Debe asignar al menos un usuario como contribuidor");
        }

        Set<Long> uniqueIds = new HashSet<>();
        Set<Long> previousIds = previous.stream().map(UserAccount::getId).collect(java.util.stream.Collectors.toSet());
        List<UserAccount> validated = new ArrayList<>();
        for (Long userId : ids) {
            if (userId == null || !uniqueIds.add(userId)) {
                throw new ApiException(BAD_REQUEST, "La lista de contribuidores contiene usuarios no válidos");
            }
            UserAccount user = users.findByIdAndCompanyId(userId, companyId)
                    .orElseThrow(() -> new ApiException(BAD_REQUEST,
                            "Todos los contribuidores deben pertenecer a esta organización"));
            if (!user.isEnabled() && !previousIds.contains(userId)) {
                throw new ApiException(BAD_REQUEST, "Solo se pueden añadir usuarios activos como contribuidores");
            }
            validated.add(user);
        }
        return validated;
    }

    private Long validateHandler(Long companyId, Long requestedHandlerId, Long previousHandlerId) {
        if (requestedHandlerId == null) return null;
        UserAccount handler = users.findByIdAndCompanyId(requestedHandlerId, companyId)
                .orElseThrow(() -> new ApiException(BAD_REQUEST,
                        "El tramitador debe pertenecer a esta organización"));
        if (!handler.isEnabled() && !requestedHandlerId.equals(previousHandlerId)) {
            throw new ApiException(BAD_REQUEST, "El tramitador debe ser un usuario activo");
        }
        return handler.getId();
    }

    private InsuranceContract requireContract(Long companyId, Long contractId) {
        return contracts.findByIdAndCompanyIdAndActiveTrue(contractId, companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Contract not found"));
    }

    private InsuranceContract requireContractIncludingInactive(Long companyId, Long contractId) {
        return contracts.findByIdAndCompanyId(contractId, companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Contract not found"));
    }

    private String normalizeContractCode(String code) {
        String normalized = code.trim().toUpperCase(java.util.Locale.ROOT);
        if (!normalized.matches("[A-Z0-9][A-Z0-9_-]{0,29}")) {
            throw new ApiException(BAD_REQUEST, "El código debe usar letras, números, guiones o guiones bajos");
        }
        return normalized;
    }

    private void ensureContractCodeAvailable(Long companyId, String code) {
        if (contracts.findByCompanyIdAndCode(companyId, code).isPresent()) {
            throw new ApiException(CONFLICT, "Ya existe un contrato con ese código");
        }
    }

    private void ensureContractCodeAvailable(Long companyId, String code, Long contractId) {
        if (contracts.existsByCompanyIdAndCodeAndIdNot(companyId, code, contractId)) {
            throw new ApiException(CONFLICT, "Ya existe un contrato con ese código");
        }
    }

    private ClaimCase requireCase(Long companyId, Long caseId) {
        return cases.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Expediente not found"));
    }

    private String trim(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public record HandlerOption(Long id, String displayName) {
    }

    public record ContributorOption(Long id, String displayName, boolean active) {
    }

    public record ContractDimensions(List<String> policyBranches, List<String> incidentTypes,
                                     List<String> incidentCauses, List<String> guarantees) {
    }

    public record ContractDimensionConfiguration(List<DimensionOption> policyBranches,
                                                 List<DimensionOption> incidentTypes,
                                                 List<DimensionOption> incidentCauses,
                                                 List<DimensionOption> guarantees) {
    }

    public record StatusOption(Long id, String label, String category) {
    }

    public record ContractStatusDetails(Long id, Long statusOptionId, String label,
                                        String category, int sortOrder, boolean initial) {
    }

    public record ContractStatusConfiguration(List<StatusOption> catalog,
                                              List<ContractStatusDetails> assigned) {
    }

    public record StatusAssignmentInput(Long statusOptionId, String label, String category,
                                        int sortOrder, boolean initial, boolean renameShared) {
    }

    public record ClassificationOptions(List<DimensionOption> policyBranches,
                                        List<DimensionOption> incidentTypes,
                                        List<DimensionOption> incidentCauses,
                                        List<DimensionOption> guarantees) {
    }

    public record CaseFields(String insurerContact, Long handlerUserId, List<Long> contributorUserIds,
                             String insuredName, String insuredDetails,
                             String responsibleName, String responsibleDetails,
                             String incidentDescription, String damageDescription,
                             LocalDate entryDate, LocalDate occurrenceDate, LocalDate prescriptionDate,
                             LocalDate terminationDate, LocalDate nextAdvanceDate, LocalDate deadlineDate,
                             String reference, Long policyBranchId, Long incidentTypeId,
                             Long incidentCauseId, Long guaranteeId, String observations) {
    }

    public record ContractSummary(Long contractId, String contractName, long totalCases) {
    }
}
