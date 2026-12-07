CREATE INDEX ix_claim_status_options_company_id
    ON claim_status_options (company_id);

ALTER TABLE claim_status_options
    DROP FOREIGN KEY fk_claim_status_options_company;

ALTER TABLE claim_status_options
    DROP INDEX uk_claim_status_option_company_label;

ALTER TABLE claim_status_options
    ADD CONSTRAINT fk_claim_status_options_company
    FOREIGN KEY (company_id) REFERENCES companies (id);

ALTER TABLE contract_statuses
    ADD COLUMN enabled BOOLEAN NOT NULL DEFAULT TRUE;
