ALTER TABLE attendance
    ADD CONSTRAINT uq_attendance_learner_batch_date
    UNIQUE (learner_id, batch_id, attendance_date);
