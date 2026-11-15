CREATE TABLE user_access_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    company_id BIGINT NOT NULL,
    actor_user_id BIGINT NOT NULL,
    target_user_id BIGINT NOT NULL,
    occurred_at TIMESTAMP(6) NOT NULL,
    previous_level VARCHAR(5),
    new_level VARCHAR(5) NOT NULL,
    CONSTRAINT pk_user_access_events PRIMARY KEY (id),
    CONSTRAINT fk_access_events_company FOREIGN KEY (company_id) REFERENCES companies (id),
    CONSTRAINT fk_access_events_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
    CONSTRAINT fk_access_events_target FOREIGN KEY (target_user_id) REFERENCES users (id),
    CONSTRAINT ck_access_events_previous CHECK (previous_level IS NULL OR previous_level IN ('USER', 'ADMIN')),
    CONSTRAINT ck_access_events_new CHECK (new_level IN ('USER', 'ADMIN'))
);

CREATE INDEX ix_access_events_target_time ON user_access_events (target_user_id, occurred_at);
