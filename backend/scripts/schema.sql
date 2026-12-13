-- Calibo AI Academy - Attendance and Leave Tracking System
-- Complete MySQL Database Schema

CREATE DATABASE IF NOT EXISTS calibo_attendance;
USE calibo_attendance;

CREATE TABLE IF NOT EXISTS users (
    user_id INT NOT NULL AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'trainer', 'learner') NOT NULL,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_email (email)
);

CREATE TABLE IF NOT EXISTS learners (
    learner_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(15) DEFAULT NULL,
    joining_date DATE DEFAULT NULL,
    PRIMARY KEY (learner_id),
    UNIQUE KEY uq_learners_user_id (user_id),
    CONSTRAINT fk_learners_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS trainers (
    trainer_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(15) DEFAULT NULL,
    PRIMARY KEY (trainer_id),
    UNIQUE KEY uq_trainers_user_id (user_id),
    CONSTRAINT fk_trainers_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS batches (
    batch_id INT NOT NULL AUTO_INCREMENT,
    batch_name VARCHAR(100) NOT NULL,
    course_name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE DEFAULT NULL,
    status ENUM('Active', 'Completed', 'Inactive') DEFAULT 'Active',
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (batch_id)
);

CREATE TABLE IF NOT EXISTS learner_batches (
    assignment_id INT NOT NULL AUTO_INCREMENT,
    learner_id INT NOT NULL,
    batch_id INT NOT NULL,
    assigned_from DATE NOT NULL,
    assigned_to DATE DEFAULT NULL,
    PRIMARY KEY (assignment_id),
    KEY idx_learner_batches_learner (learner_id),
    KEY idx_learner_batches_batch (batch_id),
    CONSTRAINT fk_learner_batches_learner
        FOREIGN KEY (learner_id) REFERENCES learners(learner_id),
    CONSTRAINT fk_learner_batches_batch
        FOREIGN KEY (batch_id) REFERENCES batches(batch_id)
);

CREATE TABLE IF NOT EXISTS trainer_batches (
    assignment_id INT NOT NULL AUTO_INCREMENT,
    trainer_id INT NOT NULL,
    batch_id INT NOT NULL,
    assigned_from DATE NOT NULL,
    assigned_to DATE DEFAULT NULL,
    PRIMARY KEY (assignment_id),
    KEY idx_trainer_batches_trainer (trainer_id),
    KEY idx_trainer_batches_batch (batch_id),
    CONSTRAINT fk_trainer_batches_trainer
        FOREIGN KEY (trainer_id) REFERENCES trainers(trainer_id),
    CONSTRAINT fk_trainer_batches_batch
        FOREIGN KEY (batch_id) REFERENCES batches(batch_id)
);

CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INT NOT NULL AUTO_INCREMENT,
    learner_id INT NOT NULL,
    batch_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    status ENUM('Present', 'Absent', 'Late', 'On Leave') NOT NULL,
    marked_by INT DEFAULT NULL,
    remarks VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (attendance_id),
    UNIQUE KEY uq_attendance_learner_batch_date (learner_id, batch_id, attendance_date),
    KEY idx_attendance_batch (batch_id),
    KEY idx_attendance_marked_by (marked_by),
    CONSTRAINT fk_attendance_learner
        FOREIGN KEY (learner_id) REFERENCES learners(learner_id),
    CONSTRAINT fk_attendance_batch
        FOREIGN KEY (batch_id) REFERENCES batches(batch_id),
    CONSTRAINT fk_attendance_marked_by
        FOREIGN KEY (marked_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS attendance_audit_logs (
    log_id INT NOT NULL AUTO_INCREMENT,
    attendance_id INT NOT NULL,
    changed_by INT NOT NULL,
    old_status ENUM('Present', 'Absent', 'Late', 'On Leave') NOT NULL,
    new_status ENUM('Present', 'Absent', 'Late', 'On Leave') NOT NULL,
    changed_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (log_id),
    KEY idx_audit_attendance (attendance_id),
    KEY idx_audit_changed_by (changed_by),
    CONSTRAINT fk_audit_attendance
        FOREIGN KEY (attendance_id) REFERENCES attendance(attendance_id),
    CONSTRAINT fk_audit_changed_by
        FOREIGN KEY (changed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS leave_applications (
    leave_id INT NOT NULL AUTO_INCREMENT,
    learner_id INT NOT NULL,
    leave_type ENUM('Full Day', 'Half Day') NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    reason TEXT NOT NULL,
    supporting_document VARCHAR(255) DEFAULT NULL,
    submission_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Pending', 'Approved', 'Rejected', 'Cancelled') DEFAULT 'Pending',
    PRIMARY KEY (leave_id),
    KEY idx_leave_learner (learner_id),
    CONSTRAINT fk_leave_learner
        FOREIGN KEY (learner_id) REFERENCES learners(learner_id)
);

CREATE TABLE IF NOT EXISTS leave_approvals (
    approval_id INT NOT NULL AUTO_INCREMENT,
    leave_id INT NOT NULL,
    approved_by INT NOT NULL,
    decision ENUM('Approved', 'Rejected') NOT NULL,
    remarks VARCHAR(255) DEFAULT NULL,
    decision_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (approval_id),
    KEY idx_leave_approvals_leave (leave_id),
    KEY idx_leave_approvals_user (approved_by),
    CONSTRAINT fk_leave_approvals_leave
        FOREIGN KEY (leave_id) REFERENCES leave_applications(leave_id),
    CONSTRAINT fk_leave_approvals_user
        FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS holidays (
    holiday_id INT NOT NULL AUTO_INCREMENT,
    holiday_name VARCHAR(100) NOT NULL,
    holiday_date DATE NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (holiday_id),
    UNIQUE KEY uq_holidays_date (holiday_date)
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    message VARCHAR(255) NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id),
    KEY idx_notifications_user (user_id),
    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
);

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
    ('allow_past_leave_applications', '1'),
    ('attendance_correction_window_days', '7');

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (token_id),
    KEY idx_password_reset_user (user_id),
    KEY idx_password_reset_hash (token_hash),
    CONSTRAINT fk_password_reset_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE
);
