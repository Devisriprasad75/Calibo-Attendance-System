CREATE TABLE IF NOT EXISTS academy_settings (
    setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_by INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_academy_settings_updated_by
        FOREIGN KEY (updated_by) REFERENCES users(user_id)
        ON DELETE SET NULL
);

INSERT IGNORE INTO academy_settings (setting_key, setting_value)
VALUES
    ('trainer_leave_approval_enabled', '1'),
    ('allow_past_leave_applications', '1');
