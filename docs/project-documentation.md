# Calibo AI Academy — Project Documentation & BRD Traceability

## 1. Business Requirement Understanding

Calibo AI Academy conducts simultaneous technical training batches across multiple programs (such as `AI Academy Batch-1`, `DIET Path-1 Batch-1`, `DIET Path-2 Batch-1`, and `DIET Path-2 Batch-2`). The system centralizes daily attendance tracking, leave submission/approval, holiday exclusions, audit logging, and analytical reporting across three role-scoped portals:

- **Admin**: Manages academy setup (batches, trainers, learners, assignments, batch transfers, holidays, policy settings), monitors academy-wide attendance and audit logs, reviews leave requests, and generates Daily, Monthly, Batch-wise, and Individual reports with CSV export.
- **Trainer**: Views assigned batches and learner rosters, marks daily attendance for active assigned learners, corrects records within the configured correction window, reviews leave requests (when permitted by Admin settings), and generates/exports assigned-batch reports.
- **Learner**: Tracks personal attendance percentage and working-day totals, inspects daily status on a color-coded monthly calendar, submits Full-Day or Half-Day leave applications (with optional document upload), cancels pending requests, receives decision notifications, and exports personal attendance reports.

## 2. Functional Requirements Traceability (FR-01 to FR-20)

| ID | Requirement | Backend Implementation | Frontend Screen |
| --- | --- | --- | --- |
| FR-01 | User authentication and login | `authController.js` (`login`, `forgotPassword`, `resetPassword`, `changePassword`) | `LoginPage.jsx`, `AccountPages.jsx` |
| FR-02 | Role-based access control | `authMiddleware.js` (JWT + DB `is_active`), `roleMiddleware.js` | `App.jsx` role-scoped navigation & guards |
| FR-03 | Admin dashboard | `dashboardController.js` (`adminDashboard`) | `DashboardPage.jsx` |
| FR-04 | Batch management | `batchController.js` | `BatchesPage.jsx` |
| FR-05 | Trainer management | `trainerController.js` | `PeoplePage.jsx` (`kind="trainer"`) |
| FR-06 | Learner management | `learnerController.js` | `PeoplePage.jsx` (`kind="learner"`) |
| FR-07 | Trainer-batch assignment | `trainerController.js` (`assignTrainerToBatch`, `unassignTrainerFromBatch`) | `AssignmentsPage.jsx` |
| FR-08 | Learner-batch assignment & transfer | `learnerController.js` (`assignLearnerToBatch`, `transferLearner`, `getLearnerAssignments`) | `AssignmentsPage.jsx`, `PeoplePage.jsx` (History modal) |
| FR-09 | Daily attendance marking | `attendanceController.js` (`getDailyAttendance`, `saveAttendance`) | `AttendancePage.jsx` |
| FR-10 | Attendance correction | `attendanceController.js` (`correctAttendance`, `getAttendanceAuditLogs`) | `AttendancePage.jsx` (Correction modal & Audit Logs) |
| FR-11 | Learner leave application | `leaveController.js` (`applyLeave`, `cancelLeave`, `downloadLeaveDocument`) | `LeavesPage.jsx` |
| FR-12 | Leave approval/rejection | `leaveController.js` (`decideLeave`), `settingsController.js` | `LeavesPage.jsx` (Review modal) |
| FR-13 | Leave application history | `leaveController.js` (`getMyLeaves`, `getLeaves`) | `LeavesPage.jsx` |
| FR-14 | Daily attendance reports | `reportController.js` (`getDailyReport`) | `ReportsPage.jsx` (`daily`) |
| FR-15 | Monthly attendance reports | `reportController.js` (`getReport`) | `ReportsPage.jsx` (`monthly`) |
| FR-16 | Attendance percentage calculation | `reportController.js` (`summarizeAttendanceRows`) | `DashboardPage.jsx`, `AttendancePage.jsx`, `ReportsPage.jsx` |
| FR-17 | Individual learner reports | `reportController.js` (`getReport`), `attendanceController.js`, `leaveController.js` | `ReportsPage.jsx` (`individual`) |
| FR-18 | Batch-wise reports | `reportController.js` (`getBatchReport`) | `ReportsPage.jsx` (`batch`) |
| FR-19 | Notifications | `leaveController.js` (`getNotifications`, `markNotificationRead`, `markAllNotificationsRead`) | `AccountPages.jsx` (`NotificationsPage`), `App.jsx` badge |
| FR-20 | Excel/CSV report export | `csvUtils.js`, `reportController.js` (`format=csv`) | `ReportsPage.jsx` (`Export CSV`) |

## 3. Non-Functional Requirements & Business Rules Coverage

- **Security & RBAC**: Passwords hashed with `bcryptjs`; JWT auth with `authMiddleware` re-checking `users.is_active` on every request; `roleMiddleware` + batch/learner ownership queries prevent cross-role and cross-batch access.
- **Data Integrity**: Unique DB constraints on `users.email`, `holidays.holiday_date`, and `(learner_id, batch_id, attendance_date)` in `attendance`; transactional `FOR UPDATE` locks for batch transfers, single-active-batch assignment, and non-overlapping leave approvals.
- **Auditability**: Attendance corrections write to `attendance_audit_logs` with `changed_by`, `old_status`, `new_status`, and timestamp; leave decisions write to `leave_approvals` with `approved_by`, `decision`, `remarks`, and timestamp.
- **Attendance Percentage Rule**: `Countable Working Days = Present + Absent + Late` (Approved Leave and Holidays excluded). `Attendance % = ((Present + Late) / Countable Working Days) * 100`.

## 4. Deliverables Index (BRD Section 14)

- **Database Schema & Migrations**: [schema.sql](../backend/scripts/schema.sql), [seed.sql](../backend/scripts/seed.sql), [migrations/](../backend/scripts/migrations)
- **Architecture & ER Diagram**: [architecture.md](architecture.md)
- **Use Case Diagram, DFD (Level 0 & 1), Sequence & Screen Wireframes**: [diagrams-and-wireframes.md](diagrams-and-wireframes.md)
- **API Documentation (OpenAPI 3.0.3)**: [openapi.yaml](openapi.yaml)
- **Automated Test Suite**: [backend/tests/](../backend/tests)
