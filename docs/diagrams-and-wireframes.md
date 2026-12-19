# Calibo AI Academy — System Diagrams & Screen Designs

This document fulfills the design and documentation deliverables defined in **Section 14** of the Business Requirement Document (BRD).

## 1. Use Case Diagram

```mermaid
flowchart LR
    Admin["Admin"]
    Trainer["Trainer"]
    Learner["Learner"]

    subgraph System["Calibo AI Academy Attendance & Leave System"]
        UC1["Sign In / Reset & Change Password"]
        UC2["Manage Batches & Holidays"]
        UC3["Manage Trainers & Learners"]
        UC4["Assign / Transfer Batches"]
        UC5["Configure Academy Settings"]
        UC6["View Assigned Batches & Roster"]
        UC7["Mark & Correct Daily Attendance"]
        UC8["View Attendance Audit Logs"]
        UC9["Apply / Cancel Leave Request"]
        UC10["Approve / Reject Leave Request"]
        UC11["View Attendance Calendar & History"]
        UC12["Generate & Export Reports (Daily/Monthly/Batch/Individual)"]
        UC13["View & Mark Notifications"]
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4
    Admin --> UC5
    Admin --> UC7
    Admin --> UC8
    Admin --> UC10
    Admin --> UC12
    Admin --> UC13

    Trainer --> UC1
    Trainer --> UC6
    Trainer --> UC7
    Trainer --> UC8
    Trainer --> UC10
    Trainer --> UC12
    Trainer --> UC13

    Learner --> UC1
    Learner --> UC9
    Learner --> UC11
    Learner --> UC12
    Learner --> UC13
```

## 2. Data Flow Diagram (DFD)

### Level 0 (Context Diagram)

```mermaid
flowchart LR
    Admin["Admin"] -->|"Batches, Users, Assignments, Holidays, Settings, Leave Decisions"| Core(("Calibo Attendance & Leave System"))
    Core -->|"Dashboards, Audit Logs, Reports & CSV"| Admin

    Trainer["Trainer"] -->|"Daily Attendance, Corrections, Leave Decisions"| Core
    Core -->|"Assigned Rosters, Leave Queue, Batch Reports"| Trainer

    Learner["Learner"] -->|"Leave Applications, Supporting Docs, Cancellations"| Core
    Core -->|"Attendance Calendar, Leave Status, Notifications, Personal Report"| Learner
```

### Level 1 (Process Decomposition)

```mermaid
flowchart TD
    U["Authenticated User"] -->|"Credentials / JWT"| P1(("1.0 Auth & RBAC"))
    P1 <--> D1[("users / password_reset_tokens")]

    P1 -->|"Admin"| P2(("2.0 Academy & Batch Setup"))
    P2 <--> D2[("batches / trainers / learners / assignments / holidays / settings")]

    P1 -->|"Admin / Trainer"| P3(("3.0 Attendance Tracking & Correction"))
    D2 -->|"Active Roster & Holidays"| P3
    D4 -->|"Approved Leave Overlay"| P3
    P3 <--> D3[("attendance / attendance_audit_logs")]

    P1 -->|"Learner / Trainer / Admin"| P4(("4.0 Leave & Notification Workflow"))
    P4 <--> D4[("leave_applications / leave_approvals / notifications")]
    P4 -->|"Sync On Leave Rows"| D3

    D2 --> P5(("5.0 Analytics & CSV Reporting"))
    D3 --> P5
    D4 --> P5
    P5 -->|"Daily / Monthly / Batch / Individual Reports"| U
```

## 3. Attendance & Leave Workflow (Sequence)

```mermaid
sequenceDiagram
    actor Learner
    actor Trainer
    participant API as Express API
    participant DB as MySQL

    Learner->>API: POST /api/leaves (Full Day / Half Day + optional file)
    API->>DB: Validate active batch, dates & no overlap; save Pending
    API->>DB: Notify assigned trainers & active admins
    Trainer->>API: PATCH /api/leaves/:id/decision (Approved + remarks)
    API->>DB: Record leave_approvals & insert/update 'On Leave' attendance
    API->>DB: Notify learner of decision
    Trainer->>API: POST /api/attendance (batch_id, attendance_date, records)
    API->>DB: Validate active batch, non-holiday, non-future; skip On Leave rows
    Learner->>API: GET /api/reports?month=YYYY-MM
    API-->>Learner: Present, Late, Absent, On Leave & Attendance %
```

## 4. UI Navigation & Screen Wireframes

### Role-Based Screen Map

- **Common Screens**: Sign In (`/login` state), Forgot / Reset Password (inline toggle), My Profile & Change Password, Notifications (with unread badge & mark-all-read).
- **Admin Screens**: Admin Dashboard (9 KPI cards), Batch Management (CRUD + status + roster modal), Learner Management (CRUD + status + transfer history), Trainer Management (CRUD + status), Batch Assignments (Assign/Transfer/Unassign), Attendance Management (Daily marking + History + Correction + Audit Logs), Leave Management (Filters + Details + Approve/Reject), Holiday Management (CRUD), Reports & Analytics (Daily/Monthly/Batch/Individual + CSV), Academy Settings.
- **Trainer Screens**: Trainer Dashboard, My Assigned Batches, Attendance Management (assigned batches only, correction window enforced), Leave Requests (assigned batches, respects admin toggle), Reports & Analytics (assigned batches + CSV).
- **Learner Screens**: Learner Dashboard (including Total Working Days & Attendance %), My Attendance (monthly color-coded calendar + history), My Leave (Apply Full/Half Day + attachment + My Applications + Details + Cancel Pending), My Reports (individual summary + attendance/leave history + CSV).

### Primary Portal Wireframe Layout

```text
+-------------------------------------------------------------------------+
| [C] Calibo AI Academy| Academic workspace        [ROLE] user@calibo.com |
| Attendance System    +--------------------------------------------------+
| -------------------- | CALIBO AI ACADEMY                                |
| > Dashboard         |  Page Title                        Subtitle text  |
|   Batches / ...     | ------------------------------------------------- |
|   Attendance        |  [KPI Card 1] [KPI Card 2] [KPI Card 3] [KPI 4]   |
|   Leave requests    |                                                   |
|   Reports           |  +---------------------------------------------+  |
|   Notifications [2] |  | Panel Header                 [Action / CSV] |  |
|   Profile           |  | Toolbar / Filters / Form Controls           |  |
|                     |  | Data Table / Monthly Calendar Grid          |  |
| [Sign out]          |  +---------------------------------------------+  |
+-------------------------------------------------------------------------+
```

## 5. Business Rules Summary (BRD Sec 5.6 & 10)

- **Attendance Percentage Formula**: `((Present + Late) / (Present + Absent + Late)) * 100`. Approved Leave (`On Leave`) and Holidays are excluded from countable working days.
- **Uniqueness & Integrity**: One attendance record per `(learner_id, batch_id, attendance_date)`; one active batch (`assigned_to IS NULL`) per learner at a time; historical batch assignments are preserved on transfer.
- **Access & Audit**: Deactivated users are blocked immediately in `authMiddleware`; trainers cannot access unassigned batches or overwrite `On Leave` attendance; attendance status changes write to `attendance_audit_logs`.
