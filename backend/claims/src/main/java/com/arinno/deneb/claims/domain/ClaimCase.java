package com.arinno.deneb.claims.domain;

import com.arinno.deneb.organization.domain.UserAccount;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "claim_cases")
public class ClaimCase {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(name = "contract_id", nullable = false)
    private Long contractId;

    @Column(name = "status_id", nullable = false)
    private Long statusId;

    @Column(name = "external_number", nullable = false, length = 100)
    private String externalNumber;

    @Column(name = "insurer_contact", length = 160)
    private String insurerContact;

    @Column(name = "handler_user_id")
    private Long handlerUserId;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "claim_case_contributors",
            joinColumns = @JoinColumn(name = "case_id"),
            inverseJoinColumns = @JoinColumn(name = "contributor_user_id"))
    private List<UserAccount> contributors = new ArrayList<>();

    @Column(name = "insured_name", length = 200)
    private String insuredName;

    @Column(name = "insured_details", columnDefinition = "TEXT")
    private String insuredDetails;

    @Column(name = "responsible_name", length = 200)
    private String responsibleName;

    @Column(name = "responsible_details", columnDefinition = "TEXT")
    private String responsibleDetails;

    @Column(name = "incident_description", columnDefinition = "TEXT")
    private String incidentDescription;

    @Column(name = "damage_description", columnDefinition = "TEXT")
    private String damageDescription;

    @Column(name = "entry_date")
    private LocalDate entryDate;

    @Column(name = "occurrence_date")
    private LocalDate occurrenceDate;

    @Column(name = "prescription_date")
    private LocalDate prescriptionDate;

    @Column(name = "termination_date")
    private LocalDate terminationDate;

    @Column(name = "next_advance_date")
    private LocalDate nextAdvanceDate;

    @Column(name = "deadline_date")
    private LocalDate deadlineDate;

    @Column(name = "claim_reference", length = 100)
    private String reference;

    @Column(name = "policy_branch_id")
    private Long policyBranchId;

    @Column(name = "incident_type_id")
    private Long incidentTypeId;

    @Column(name = "incident_cause_id")
    private Long incidentCauseId;

    @Column(name = "guarantee_id")
    private Long guaranteeId;

    @Column(columnDefinition = "TEXT")
    private String observations;

    @Column(name = "created_by_user_id", nullable = false)
    private Long createdByUserId;

    @Column(name = "updated_by_user_id", nullable = false)
    private Long updatedByUserId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected ClaimCase() {
    }

    public ClaimCase(Long companyId, Long contractId, Long statusId, String externalNumber,
                     Long actorUserId) {
        this.companyId = companyId;
        this.contractId = contractId;
        this.statusId = statusId;
        this.externalNumber = normalizeNumber(externalNumber);
        this.createdByUserId = actorUserId;
        this.updatedByUserId = actorUserId;
        this.createdAt = LocalDateTime.now(ZoneOffset.UTC);
        this.updatedAt = createdAt;
    }

    public void update(String insurerContact, Long handlerUserId, String insuredName, String insuredDetails,
                       String responsibleName, String responsibleDetails, String incidentDescription,
                       String damageDescription, LocalDate entryDate, LocalDate occurrenceDate,
                       LocalDate prescriptionDate, LocalDate terminationDate, LocalDate nextAdvanceDate,
                       LocalDate deadlineDate, String reference, Long policyBranchId,
                       Long incidentTypeId, Long incidentCauseId, Long guaranteeId, String observations,
                       Long actorUserId) {
        this.insurerContact = insurerContact;
        this.handlerUserId = handlerUserId;
        this.insuredName = insuredName;
        this.insuredDetails = insuredDetails;
        this.responsibleName = responsibleName;
        this.responsibleDetails = responsibleDetails;
        this.incidentDescription = incidentDescription;
        this.damageDescription = damageDescription;
        this.entryDate = entryDate;
        this.occurrenceDate = occurrenceDate;
        this.prescriptionDate = prescriptionDate;
        this.terminationDate = terminationDate;
        this.nextAdvanceDate = nextAdvanceDate;
        this.deadlineDate = deadlineDate;
        this.reference = reference;
        this.policyBranchId = policyBranchId;
        this.incidentTypeId = incidentTypeId;
        this.incidentCauseId = incidentCauseId;
        this.guaranteeId = guaranteeId;
        this.observations = observations;
        this.updatedByUserId = actorUserId;
        this.updatedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public void changeStatus(Long statusId, Long actorUserId) {
        this.statusId = statusId;
        this.updatedByUserId = actorUserId;
        this.updatedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    private static String normalizeNumber(String value) {
        return value.trim().toUpperCase(java.util.Locale.ROOT);
    }

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public Long getContractId() { return contractId; }
    public Long getStatusId() { return statusId; }
    public String getExternalNumber() { return externalNumber; }
    public String getInsurerContact() { return insurerContact; }
    public Long getHandlerUserId() { return handlerUserId; }
    public List<UserAccount> getContributors() { return contributors; }
    public void setContributors(List<UserAccount> contributors) {
        this.contributors = new ArrayList<>(contributors);
    }
    public String getInsuredName() { return insuredName; }
    public String getInsuredDetails() { return insuredDetails; }
    public String getResponsibleName() { return responsibleName; }
    public String getResponsibleDetails() { return responsibleDetails; }
    public String getIncidentDescription() { return incidentDescription; }
    public String getDamageDescription() { return damageDescription; }
    public LocalDate getEntryDate() { return entryDate; }
    public LocalDate getOccurrenceDate() { return occurrenceDate; }
    public LocalDate getPrescriptionDate() { return prescriptionDate; }
    public LocalDate getTerminationDate() { return terminationDate; }
    public LocalDate getNextAdvanceDate() { return nextAdvanceDate; }
    public LocalDate getDeadlineDate() { return deadlineDate; }
    public String getReference() { return reference; }
    public Long getPolicyBranchId() { return policyBranchId; }
    public Long getIncidentTypeId() { return incidentTypeId; }
    public Long getIncidentCauseId() { return incidentCauseId; }
    public Long getGuaranteeId() { return guaranteeId; }
    public String getObservations() { return observations; }
    public Long getCreatedByUserId() { return createdByUserId; }
    public Long getUpdatedByUserId() { return updatedByUserId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
