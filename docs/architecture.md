# Architecture and Data Model

## System flow

```mermaid
flowchart LR
    U[React UI] -->|JWT| A[Express API]
    A -->|SQL| D[(MySQL)]
    A -->|RBAC| R{Admin / Trainer / Learner}
    R --> A
```

## Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o| LEARNERS : profile
    USERS ||--o| TRAINERS : profile
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ PASSWORD_RESET_TOKENS : owns
    LEARNERS ||--o{ LEARNER_BATCHES : assigned
    BATCHES ||--o{ LEARNER_BATCHES : contains
    TRAINERS ||--o{ TRAINER_BATCHES : assigned
    BATCHES ||--o{ TRAINER_BATCHES : has
    LEARNERS ||--o{ ATTENDANCE : has
    BATCHES ||--o{ ATTENDANCE : contains
    ATTENDANCE ||--o{ ATTENDANCE_AUDIT_LOGS : corrected
    LEARNERS ||--o{ LEAVE_APPLICATIONS : submits
    LEAVE_APPLICATIONS ||--o{ LEAVE_APPROVALS : decision
```

## User workflows

### Attendance

1. Admin or trainer selects an assigned batch and date.
2. Backend validates batch access and learner assignment.
3. Active learners receive Present, Absent, Late, or approved-leave status.
4. The unique `(learner_id, batch_id, attendance_date)` constraint prevents duplicates.
5. Corrections create audit-log records.

### Leave

1. Learner submits a leave request.
2. Backend validates dates and approved-leave overlap.
3. Trainer or admin decides based on role and academy settings.
4. Approval creates On Leave attendance records for assigned batch dates, excluding holidays.
5. Learner is notified and can view the decision and remarks.

## Attendance calculation

```text
Countable working days = Present + Absent + Late
Attended days = Present + Late
Percentage = Attended days / Countable working days * 100
Approved leave and holidays are excluded
```
