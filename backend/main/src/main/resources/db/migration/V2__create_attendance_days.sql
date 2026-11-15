CREATE TABLE attendance_days (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    work_date DATE NOT NULL,
    clock_in_at DATETIME(6) NOT NULL,
    clock_out_at DATETIME(6) NULL,
    CONSTRAINT pk_attendance_days PRIMARY KEY (id),
    CONSTRAINT uk_attendance_days_user_date UNIQUE (user_id, work_date),
    CONSTRAINT fk_attendance_days_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT chk_attendance_days_clock_out CHECK (clock_out_at IS NULL OR clock_out_at >= clock_in_at)
);
