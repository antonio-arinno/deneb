package com.arinno.deneb.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "claim_status_options")
public class ClaimStatusOption {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(nullable = false, length = 120)
    private String label;

    @Column(name = "common_category", nullable = false, length = 30)
    private String commonCategory;

    protected ClaimStatusOption() {
    }

    public ClaimStatusOption(Long companyId, String label, String commonCategory) {
        this.companyId = companyId;
        this.label = label;
        this.commonCategory = commonCategory;
    }

    public Long getId() { return id; }
    public Long getCompanyId() { return companyId; }
    public String getLabel() { return label; }
    public String getCommonCategory() { return commonCategory; }

    public void rename(String label) {
        this.label = label;
    }
}
