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

-- --------------------------------------------------------
-- Seed Data (Demo Accounts with Pre-Hashed Passwords)
-- --------------------------------------------------------

INSERT INTO users (email, password_hash, role, is_active)
VALUES
    ('admin@calibo.com', '$2b$10$bR.AnZDsF4Ox95kpUnHuMu.AAxFgjxi57cnh5nG6odH7ZbR3czKAS', 'admin', 1),
    ('trainer1@calibo.com', '$2b$10$wWSP7Qu7IzUJT4p6EJJgn.bKJpQCBt35GKc.XKxmf.vMvj/SxSYB2', 'trainer', 1),
    ('trainer2@calibo.com', '$2b$10$wFyriAHLi/npl/VlZc6M4eutvqt2/EWoRWQgw5wBz9YYW/HUnkvCi', 'trainer', 1),
    ('learner1@calibo.com', '$2b$10$yuh7K9KP0cHMR6ivoebfR.ry1lNGpo7Gw/oca3Zj9R/vJ79k/WjXi', 'learner', 1),
    ('learner2@calibo.com', '$2b$10$pI35vvLlHdXG00gzZ2Jdh.MOtPL8quhkx2HGOR/oP3RQ1UARv4OXW', 'learner', 1),
    ('learner3@calibo.com', '$2b$10$c0cZOIkwb2ojwoG.IDnkO..FcDShVTWeeRwmeri1KcnOnW0j3A1YG', 'learner', 1)
ON DUPLICATE KEY UPDATE email = VALUES(email);

INSERT IGNORE INTO trainers (user_id, full_name, mobile)
SELECT user_id, 'Rahul Sharma', '9000000001' FROM users WHERE email = 'trainer1@calibo.com';

INSERT IGNORE INTO trainers (user_id, full_name, mobile)
SELECT user_id, 'Anita Rao', '9000000002' FROM users WHERE email = 'trainer2@calibo.com';

INSERT IGNORE INTO learners (user_id, full_name, mobile, joining_date)
SELECT user_id, 'John Kumar', '9100000001', '2026-01-05' FROM users WHERE email = 'learner1@calibo.com';

INSERT IGNORE INTO learners (user_id, full_name, mobile, joining_date)
SELECT user_id, 'David Singh', '9100000002', '2026-01-05' FROM users WHERE email = 'learner2@calibo.com';

INSERT IGNORE INTO learners (user_id, full_name, mobile, joining_date)
SELECT user_id, 'Priya Reddy', '9100000003', '2026-01-06' FROM users WHERE email = 'learner3@calibo.com';

INSERT INTO batches (batch_name, course_name, start_date, end_date, status)
SELECT 'AI Academy Batch-1', 'Artificial Intelligence', '2026-01-05', '2026-06-30', 'Active'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM batches WHERE batch_name = 'AI Academy Batch-1');

INSERT INTO batches (batch_name, course_name, start_date, end_date, status)
SELECT 'DIET Path-1 Batch-1', 'Web Development', '2026-02-01', '2026-07-31', 'Active'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM batches WHERE batch_name = 'DIET Path-1 Batch-1');

INSERT IGNORE INTO trainer_batches (trainer_id, batch_id, assigned_from)
SELECT t.trainer_id, b.batch_id, '2026-01-05'
FROM trainers t JOIN batches b
WHERE t.full_name = 'Rahul Sharma' AND b.batch_name = 'AI Academy Batch-1';

INSERT IGNORE INTO trainer_batches (trainer_id, batch_id, assigned_from)
SELECT t.trainer_id, b.batch_id, '2026-02-01'
FROM trainers t JOIN batches b
WHERE t.full_name = 'Anita Rao' AND b.batch_name = 'DIET Path-1 Batch-1';

INSERT IGNORE INTO learner_batches (learner_id, batch_id, assigned_from)
SELECT l.learner_id, b.batch_id, l.joining_date
FROM learners l JOIN batches b
WHERE l.full_name = 'John Kumar' AND b.batch_name = 'AI Academy Batch-1';

INSERT IGNORE INTO learner_batches (learner_id, batch_id, assigned_from)
SELECT l.learner_id, b.batch_id, l.joining_date
FROM learners l JOIN batches b
WHERE l.full_name = 'David Singh' AND b.batch_name = 'AI Academy Batch-1';

INSERT IGNORE INTO learner_batches (learner_id, batch_id, assigned_from)
SELECT l.learner_id, b.batch_id, l.joining_date
FROM learners l JOIN batches b
WHERE l.full_name = 'Priya Reddy' AND b.batch_name = 'DIET Path-1 Batch-1';

INSERT INTO batches (batch_name, course_name, start_date, end_date, status)
SELECT 'DIET Path-2 Batch-1', 'Data Engineering', '2026-03-01', '2026-08-31', 'Active'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM batches WHERE batch_name = 'DIET Path-2 Batch-1');

INSERT INTO batches (batch_name, course_name, start_date, end_date, status)
SELECT 'DIET Path-2 Batch-2', 'Cloud & DevOps', '2026-04-01', '2026-09-30', 'Active'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM batches WHERE batch_name = 'DIET Path-2 Batch-2');

INSERT IGNORE INTO holidays (holiday_name, holiday_date, description)
VALUES
    ('Academy Foundation Day', '2026-12-06', 'Annual Calibo AI Academy holiday'),
    ('Christmas Day', '2026-12-25', 'Public holiday');

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-07', 'Present', u.user_id, NULL
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'John Kumar';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-08', 'Late', u.user_id, 'Joined 10 mins late'
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'John Kumar';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-09', 'On Leave', u.user_id, 'Approved medical leave'
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'John Kumar';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-10', 'Present', u.user_id, NULL
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'John Kumar';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-07', 'Absent', u.user_id, NULL
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'David Singh';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-08', 'Present', u.user_id, NULL
FROM learners l
JOIN batches b ON b.batch_name = 'AI Academy Batch-1'
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'David Singh';

INSERT IGNORE INTO attendance (learner_id, batch_id, attendance_date, status, marked_by, remarks)
SELECT l.learner_id, b.batch_id, '2026-12-07', 'Present', u.user_id, NULL
FROM learners l
JOIN batches b ON b.batch_name = 'DIET Path-1 Batch-1'
JOIN users u ON u.email = 'trainer2@calibo.com'
WHERE l.full_name = 'Priya Reddy';

INSERT INTO leave_applications (learner_id, leave_type, from_date, to_date, reason, status)
SELECT l.learner_id, 'Full Day', '2026-12-09', '2026-12-09', 'Medical appointment', 'Approved'
FROM learners l
WHERE l.full_name = 'John Kumar'
  AND NOT EXISTS (
      SELECT 1 FROM leave_applications la
      WHERE la.learner_id = l.learner_id AND la.from_date = '2026-12-09'
  );

INSERT INTO leave_approvals (leave_id, approved_by, decision, remarks)
SELECT la.leave_id, u.user_id, 'Approved', 'Approved for medical visit'
FROM leave_applications la
JOIN learners l ON la.learner_id = l.learner_id
JOIN users u ON u.email = 'trainer1@calibo.com'
WHERE l.full_name = 'John Kumar'
  AND la.from_date = '2026-12-09'
  AND NOT EXISTS (
      SELECT 1 FROM leave_approvals ap WHERE ap.leave_id = la.leave_id
  );

INSERT INTO leave_applications (learner_id, leave_type, from_date, to_date, reason, status)
SELECT l.learner_id, 'Half Day', '2026-12-16', '2026-12-16', 'Family function in afternoon', 'Pending'
FROM learners l
WHERE l.full_name = 'David Singh'
  AND NOT EXISTS (
      SELECT 1 FROM leave_applications la
      WHERE la.learner_id = l.learner_id AND la.from_date = '2026-12-16'
  );

INSERT INTO notifications (user_id, message, is_read)
SELECT u.user_id, 'Your leave application has been approved.', 0
FROM users u
WHERE u.email = 'learner1@calibo.com'
  AND NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.user_id = u.user_id AND n.message = 'Your leave application has been approved.'
  );

INSERT INTO notifications (user_id, message, is_read)
SELECT u.user_id, 'New half day leave request from David Singh (2026-12-16).', 0
FROM users u
WHERE u.email = 'trainer1@calibo.com'
  AND NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.user_id = u.user_id AND n.message = 'New half day leave request from David Singh (2026-12-16).'
  );
