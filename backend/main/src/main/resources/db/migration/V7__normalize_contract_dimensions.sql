DROP TABLE claim_case_contributors;
DROP TABLE claim_timeline_entries;
DROP TABLE claim_cases;
DROP TABLE contract_statuses;

CREATE TABLE policy_branches (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    label VARCHAR(120) NOT NULL,
    CONSTRAINT pk_policy_branches PRIMARY KEY (id),
    CONSTRAINT fk_policy_branches_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_policy_branch_company_label UNIQUE (company_id, label),
    CONSTRAINT uk_policy_branch_id_company UNIQUE (id, company_id)
);

CREATE TABLE incident_types (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    label VARCHAR(120) NOT NULL,
    CONSTRAINT pk_incident_types PRIMARY KEY (id),
    CONSTRAINT fk_incident_types_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_incident_type_company_label UNIQUE (company_id, label),
    CONSTRAINT uk_incident_type_id_company UNIQUE (id, company_id)
);

CREATE TABLE incident_causes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    label VARCHAR(120) NOT NULL,
    CONSTRAINT pk_incident_causes PRIMARY KEY (id),
    CONSTRAINT fk_incident_causes_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_incident_cause_company_label UNIQUE (company_id, label),
    CONSTRAINT uk_incident_cause_id_company UNIQUE (id, company_id)
);

CREATE TABLE guarantees (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    label VARCHAR(120) NOT NULL,
    CONSTRAINT pk_guarantees PRIMARY KEY (id),
    CONSTRAINT fk_guarantees_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_guarantee_company_label UNIQUE (company_id, label),
    CONSTRAINT uk_guarantee_id_company UNIQUE (id, company_id)
);

CREATE TABLE claim_status_options (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    code VARCHAR(50) NOT NULL,
    label VARCHAR(120) NOT NULL,
    common_category VARCHAR(30) NOT NULL,
    CONSTRAINT pk_claim_status_options PRIMARY KEY (id),
    CONSTRAINT fk_claim_status_options_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_claim_status_option_company_label UNIQUE (company_id, label, common_category),
    CONSTRAINT uk_claim_status_option_id_company UNIQUE (id, company_id)
);

CREATE TABLE contract_statuses (
    id BIGINT NOT NULL AUTO_INCREMENT,
    contract_id BIGINT NOT NULL,
    status_option_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    sort_order INT NOT NULL,
    initial_status BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_contract_statuses PRIMARY KEY (id),
    CONSTRAINT fk_contract_status_contract FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_status_option FOREIGN KEY (status_option_id, company_id)
        REFERENCES claim_status_options (id, company_id),
    CONSTRAINT uk_contract_status_option UNIQUE (contract_id, status_option_id),
    CONSTRAINT uk_contract_status_id_contract UNIQUE (id, contract_id)
);

CREATE TABLE contract_policy_branches (
    contract_id BIGINT NOT NULL,
    option_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    CONSTRAINT pk_contract_policy_branches PRIMARY KEY (contract_id, option_id),
    CONSTRAINT fk_contract_policy_branch_contract FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_policy_branch_option FOREIGN KEY (option_id, company_id)
        REFERENCES policy_branches (id, company_id)
);

CREATE TABLE contract_incident_types (
    contract_id BIGINT NOT NULL,
    option_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    CONSTRAINT pk_contract_incident_types PRIMARY KEY (contract_id, option_id),
    CONSTRAINT fk_contract_incident_type_contract FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_incident_type_option FOREIGN KEY (option_id, company_id)
        REFERENCES incident_types (id, company_id)
);

CREATE TABLE contract_incident_causes (
    contract_id BIGINT NOT NULL,
    option_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    CONSTRAINT pk_contract_incident_causes PRIMARY KEY (contract_id, option_id),
    CONSTRAINT fk_contract_incident_cause_contract FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_incident_cause_option FOREIGN KEY (option_id, company_id)
        REFERENCES incident_causes (id, company_id)
);

CREATE TABLE contract_guarantees (
    contract_id BIGINT NOT NULL,
    option_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    CONSTRAINT pk_contract_guarantees PRIMARY KEY (contract_id, option_id),
    CONSTRAINT fk_contract_guarantee_contract FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_guarantee_option FOREIGN KEY (option_id, company_id)
        REFERENCES guarantees (id, company_id)
);

CREATE TABLE claim_cases (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    contract_id BIGINT NOT NULL,
    status_id BIGINT NOT NULL,
    external_number VARCHAR(100) NOT NULL,
    insurer_contact VARCHAR(160),
    handler_user_id BIGINT,
    insured_name VARCHAR(200),
    insured_details TEXT,
    responsible_name VARCHAR(200),
    responsible_details TEXT,
    incident_description TEXT,
    damage_description TEXT,
    entry_date DATE,
    occurrence_date DATE,
    prescription_date DATE,
    termination_date DATE,
    next_advance_date DATE,
    deadline_date DATE,
    claim_reference VARCHAR(100),
    policy_branch_id BIGINT,
    incident_type_id BIGINT,
    incident_cause_id BIGINT,
    guarantee_id BIGINT,
    observations TEXT,
    created_by_user_id BIGINT NOT NULL,
    updated_by_user_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_claim_cases PRIMARY KEY (id),
    CONSTRAINT fk_claim_cases_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT fk_claim_cases_contract_company FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE,
    CONSTRAINT fk_claim_cases_status_contract FOREIGN KEY (status_id, contract_id)
        REFERENCES contract_statuses (id, contract_id) ON DELETE CASCADE,
    CONSTRAINT fk_claim_cases_policy_branch FOREIGN KEY (contract_id, policy_branch_id)
        REFERENCES contract_policy_branches (contract_id, option_id),
    CONSTRAINT fk_claim_cases_incident_type FOREIGN KEY (contract_id, incident_type_id)
        REFERENCES contract_incident_types (contract_id, option_id),
    CONSTRAINT fk_claim_cases_incident_cause FOREIGN KEY (contract_id, incident_cause_id)
        REFERENCES contract_incident_causes (contract_id, option_id),
    CONSTRAINT fk_claim_cases_guarantee FOREIGN KEY (contract_id, guarantee_id)
        REFERENCES contract_guarantees (contract_id, option_id),
    CONSTRAINT fk_claim_cases_created_by FOREIGN KEY (created_by_user_id) REFERENCES users (id),
    CONSTRAINT fk_claim_cases_updated_by FOREIGN KEY (updated_by_user_id) REFERENCES users (id),
    CONSTRAINT fk_claim_cases_handler FOREIGN KEY (handler_user_id) REFERENCES users (id),
    CONSTRAINT uk_claim_case_external_number UNIQUE (company_id, contract_id, external_number)
);

CREATE INDEX ix_claim_cases_company_updated ON claim_cases (company_id, updated_at);
CREATE INDEX ix_claim_cases_contract_status ON claim_cases (company_id, contract_id, status_id);

CREATE TABLE claim_timeline_entries (
    id BIGINT NOT NULL AUTO_INCREMENT,
    case_id BIGINT NOT NULL,
    kind VARCHAR(20) NOT NULL,
    text TEXT NOT NULL,
    code VARCHAR(40),
    scheduled_date DATE,
    previous_status_id BIGINT,
    new_status_id BIGINT,
    actor_user_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_claim_timeline_entries PRIMARY KEY (id),
    CONSTRAINT fk_claim_timeline_case FOREIGN KEY (case_id) REFERENCES claim_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_claim_timeline_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
    CONSTRAINT fk_claim_timeline_previous_status FOREIGN KEY (previous_status_id) REFERENCES contract_statuses (id),
    CONSTRAINT fk_claim_timeline_new_status FOREIGN KEY (new_status_id) REFERENCES contract_statuses (id),
    CONSTRAINT ck_claim_timeline_kind CHECK (kind IN ('NOTE', 'AGENDA', 'STATUS_CHANGE'))
);

CREATE TABLE claim_case_contributors (
    case_id BIGINT NOT NULL,
    contributor_user_id BIGINT NOT NULL,
    CONSTRAINT pk_claim_case_contributors PRIMARY KEY (case_id, contributor_user_id),
    CONSTRAINT fk_claim_case_contributors_case
        FOREIGN KEY (case_id) REFERENCES claim_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_claim_case_contributors_user
        FOREIGN KEY (contributor_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_claim_timeline_case_created ON claim_timeline_entries (case_id, created_at);
