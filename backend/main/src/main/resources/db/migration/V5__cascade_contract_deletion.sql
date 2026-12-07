ALTER TABLE contract_statuses
    DROP CONSTRAINT fk_contract_statuses_contract;
ALTER TABLE contract_statuses
    ADD CONSTRAINT fk_contract_statuses_contract
        FOREIGN KEY (contract_id) REFERENCES insurance_contracts (id) ON DELETE CASCADE;

ALTER TABLE claim_cases
    DROP CONSTRAINT fk_claim_cases_contract_company;
ALTER TABLE claim_cases
    ADD CONSTRAINT fk_claim_cases_contract_company
        FOREIGN KEY (contract_id, company_id) REFERENCES insurance_contracts (id, company_id) ON DELETE CASCADE;

ALTER TABLE claim_cases
    DROP CONSTRAINT fk_claim_cases_status_contract;
ALTER TABLE claim_cases
    ADD CONSTRAINT fk_claim_cases_status_contract
        FOREIGN KEY (status_id, contract_id) REFERENCES contract_statuses (id, contract_id) ON DELETE CASCADE;

ALTER TABLE claim_timeline_entries
    DROP CONSTRAINT fk_claim_timeline_case;
ALTER TABLE claim_timeline_entries
    ADD CONSTRAINT fk_claim_timeline_case
        FOREIGN KEY (case_id) REFERENCES claim_cases (id) ON DELETE CASCADE;

ALTER TABLE claim_timeline_entries
    DROP CONSTRAINT fk_claim_timeline_previous_status;
ALTER TABLE claim_timeline_entries
    ADD CONSTRAINT fk_claim_timeline_previous_status
        FOREIGN KEY (previous_status_id) REFERENCES contract_statuses (id) ON DELETE CASCADE;

ALTER TABLE claim_timeline_entries
    DROP CONSTRAINT fk_claim_timeline_new_status;
ALTER TABLE claim_timeline_entries
    ADD CONSTRAINT fk_claim_timeline_new_status
        FOREIGN KEY (new_status_id) REFERENCES contract_statuses (id) ON DELETE CASCADE;
