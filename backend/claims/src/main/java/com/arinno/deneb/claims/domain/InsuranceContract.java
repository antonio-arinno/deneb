package com.arinno.deneb.claims.domain;

import com.arinno.deneb.organization.domain.UserAccount;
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
@Table(name = "insurance_contracts")
public class InsuranceContract {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(nullable = false, length = 30)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "responsible_user_id")
    private UserAccount responsibleUser;

    @Column(nullable = false)
    private boolean active = true;

    protected InsuranceContract() {
    }

    public InsuranceContract(Long companyId, String code, String name) {
        this.companyId = companyId;
        this.code = code;
        this.name = name;
    }

    public Long getId() {
        return id;
    }

    public Long getCompanyId() {
        return companyId;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public UserAccount getResponsibleUser() {
        return responsibleUser;
    }

    public boolean isActive() {
        return active;
    }

    public void update(String code, String name, UserAccount responsibleUser) {
        this.code = code;
        this.name = name;
        this.responsibleUser = responsibleUser;
    }

    public void setResponsibleUser(UserAccount responsibleUser) {
        this.responsibleUser = responsibleUser;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
