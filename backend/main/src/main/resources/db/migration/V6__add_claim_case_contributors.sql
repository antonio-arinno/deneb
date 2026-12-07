CREATE TABLE claim_case_contributors (
    case_id BIGINT NOT NULL,
    contributor_user_id BIGINT NOT NULL,
    CONSTRAINT pk_claim_case_contributors PRIMARY KEY (case_id, contributor_user_id),
    CONSTRAINT fk_claim_case_contributors_case
        FOREIGN KEY (case_id) REFERENCES claim_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_claim_case_contributors_user
        FOREIGN KEY (contributor_user_id) REFERENCES users (id) ON DELETE CASCADE
);

INSERT INTO claim_case_contributors (case_id, contributor_user_id)
SELECT id, COALESCE(handler_user_id, created_by_user_id)
FROM claim_cases;
