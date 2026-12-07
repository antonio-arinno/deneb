package com.arinno.deneb.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "contract_statuses")
public class ContractStatus {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "contract_id", nullable = false)
    private Long contractId;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "status_option_id", nullable = false)
    private ClaimStatusOption option;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "initial_status", nullable = false)
    private boolean initialStatus;

    @Column(nullable = false)
    private boolean enabled = true;

    protected ContractStatus() {
    }

    public ContractStatus(Long companyId, Long contractId, ClaimStatusOption option,
                          int sortOrder, boolean initialStatus) {
        this.companyId = companyId;
        this.contractId = contractId;
        this.option = option;
        this.sortOrder = sortOrder;
        this.initialStatus = initialStatus;
    }

    public Long getId() {
        return id;
    }

    public Long getContractId() {
        return contractId;
    }

    public Long getCompanyId() { return companyId; }
    public Long getStatusOptionId() { return option.getId(); }
    public ClaimStatusOption getOption() { return option; }
    public String getLabel() { return option.getLabel(); }
    public String getCommonCategory() { return option.getCommonCategory(); }

    public int getSortOrder() {
        return sortOrder;
    }

    public boolean isInitialStatus() {
        return initialStatus;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void configure(int sortOrder, boolean initialStatus, boolean enabled) {
        this.sortOrder = sortOrder;
        this.initialStatus = initialStatus;
        this.enabled = enabled;
    }
}
