ALTER TABLE users
    ADD CONSTRAINT uk_users_id_company UNIQUE (id, company_id);

ALTER TABLE insurance_contracts
    ADD COLUMN responsible_user_id BIGINT;

ALTER TABLE insurance_contracts
    ADD CONSTRAINT fk_insurance_contracts_responsible_user
    FOREIGN KEY (responsible_user_id, company_id) REFERENCES users (id, company_id);
