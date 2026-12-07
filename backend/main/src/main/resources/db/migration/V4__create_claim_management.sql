CREATE TABLE insurance_contracts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_insurance_contracts PRIMARY KEY (id),
    CONSTRAINT fk_insurance_contracts_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT uk_insurance_contract_company_code UNIQUE (company_id, code),
    CONSTRAINT uk_insurance_contract_id_company UNIQUE (id, company_id)
);

CREATE TABLE contract_statuses (
    id BIGINT NOT NULL AUTO_INCREMENT,
    contract_id BIGINT NOT NULL,
    code VARCHAR(50) NOT NULL,
    label VARCHAR(120) NOT NULL,
    common_category VARCHAR(30) NOT NULL,
    sort_order INT NOT NULL,
    initial_status BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_contract_statuses PRIMARY KEY (id),
    CONSTRAINT fk_contract_statuses_contract FOREIGN KEY (contract_id) REFERENCES insurance_contracts (id),
    CONSTRAINT uk_contract_status_code UNIQUE (contract_id, code),
    CONSTRAINT uk_contract_status_id_contract UNIQUE (id, contract_id)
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
    helvetia_reference VARCHAR(100),
    insurance_branch VARCHAR(120),
    incident_type VARCHAR(120),
    incident_cause VARCHAR(120),
    guarantees VARCHAR(500),
    observations TEXT,
    created_by_user_id BIGINT NOT NULL,
    updated_by_user_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_claim_cases PRIMARY KEY (id),
    CONSTRAINT fk_claim_cases_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT fk_claim_cases_contract_company FOREIGN KEY (contract_id, company_id)
        REFERENCES insurance_contracts (id, company_id),
    CONSTRAINT fk_claim_cases_status_contract FOREIGN KEY (status_id, contract_id)
        REFERENCES contract_statuses (id, contract_id),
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
    CONSTRAINT fk_claim_timeline_case FOREIGN KEY (case_id) REFERENCES claim_cases (id),
    CONSTRAINT fk_claim_timeline_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
    CONSTRAINT fk_claim_timeline_previous_status FOREIGN KEY (previous_status_id) REFERENCES contract_statuses (id),
    CONSTRAINT fk_claim_timeline_new_status FOREIGN KEY (new_status_id) REFERENCES contract_statuses (id),
    CONSTRAINT ck_claim_timeline_kind CHECK (kind IN ('NOTE', 'AGENDA', 'STATUS_CHANGE'))
);

CREATE INDEX ix_claim_timeline_case_created ON claim_timeline_entries (case_id, created_at);
