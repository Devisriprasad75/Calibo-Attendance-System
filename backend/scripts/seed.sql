USE calibo_attendance;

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
