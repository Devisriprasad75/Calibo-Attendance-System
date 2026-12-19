# Requirements Specification — Calibo AI Academy Attendance & Leave Tracking System

## 1. Project Overview

Calibo AI Academy conducts multiple technical training programs across simultaneous batches, each with enrolled learners and assigned trainers. This web-based, responsive system centralizes daily attendance marking, leave application and approval workflows, holiday management, audit logging, and attendance reporting across three role-based portals (**Admin**, **Trainer**, and **Learner**).

## 2. Business Objectives

1. Maintain centralized attendance records for all academy learners.
2. Manage multiple batches and their assigned trainers.
3. Allow learners to apply for leave online with optional supporting documents.
4. Allow trainers (when authorized by Admin) or administrators to approve/reject leave applications with remarks.
5. Track daily attendance (`Present`, `Absent`, `Late`, `On Leave`) for every active learner.
6. Generate daily, monthly, individual learner, and batch-wise attendance reports.
7. Calculate attendance percentages automatically.
8. Reduce manual attendance tracking and paperwork.
9. Provide transparency to learners via dashboards, calendars, and notifications.
10. Maintain historical attendance, leave, and batch-transfer records.

## 3. User Role Requirements

### Role 1: Admin
- Authenticate via email/password and manage own password.
- View Admin Dashboard KPIs: active learners, active trainers, active batches, today's present/absent/on-leave counts, pending leave applications, overall attendance percentage, active batch overview, and recent pending leaves.
- Full Batch Management (`Create`, `View`, `Update`, `Activate/Deactivate`, `Delete`, view batch roster).
- Full Trainer & Learner Management (`Register`, `View`, `Update`, `Activate/Deactivate`, view learner batch transfer history).
- Assign trainers to one or multiple batches, unassign trainers, assign learners to a single active batch, and transfer learners between batches while preserving historical records.
- View/filter attendance across all batches, mark attendance manually, correct records with audit logging, manage academy holidays, configure leave/correction policies, and generate/export all reports.

### Role 2: Trainer
- Log in and access **only** batches assigned by Admin.
- View Trainer Dashboard KPIs (assigned batches, active learners, today's summary, pending leaves, batch-wise attendance %).
- View assigned batch details and learner rosters (with contact details). Cannot create or delete batches.
- Mark daily attendance (`Present`, `Absent`, `Late`, `On Leave`) for active learners in assigned batches, and edit records within the Admin-configured correction window without overwriting approved `On Leave` records.
- Review leave requests for assigned batches, view reason/dates/supporting documents, approve/reject with remarks (when enabled by Admin), and generate/export reports for assigned batches.

### Role 3: Learner
- Log in and access **only** personal attendance, leave, and profile information.
- View Learner Dashboard KPIs (Learner ID, name, batch, course, total working days, present, absent, late, approved leave, attendance %, pending leaves, recent attendance).
- View daily attendance lookup, color-coded Monthly Attendance Calendar (`Present`, `Absent`, `Late`, `Approved Leave`, `Pending Leave`, `Holiday`), and attendance history.
- Submit `Full Day` or `Half Day` leave requests with reason and optional supporting document, view leave history/remarks, cancel `Pending` requests, receive decision notifications, and export personal attendance CSV reports.

## 4. Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-01 | User authentication and login | High |
| FR-02 | Role-based access control | High |
| FR-03 | Admin dashboard | High |
| FR-04 | Batch management | High |
| FR-05 | Trainer management | High |
| FR-06 | Learner management | High |
| FR-07 | Trainer-batch assignment | High |
| FR-08 | Learner-batch assignment | High |
| FR-09 | Daily attendance marking | High |
| FR-10 | Attendance correction | Medium |
| FR-11 | Learner leave application | High |
| FR-12 | Leave approval/rejection | High |
| FR-13 | Leave application history | High |
| FR-14 | Daily attendance reports | High |
| FR-15 | Monthly attendance reports | High |
| FR-16 | Attendance percentage calculation | High |
| FR-17 | Individual learner reports | High |
| FR-18 | Batch-wise reports | High |
| FR-19 | Notifications | Medium |
| FR-20 | Excel/CSV report export | Medium |

## 5. Non-Functional Requirements

- **Security**: Passwords hashed with `bcryptjs`; JWT authentication verifying active user status; strict role, batch, and learner-level authorization.
- **Performance & Scalability**: Relational MySQL schema with foreign keys, indexes, and connection pooling supporting multiple batches and large learner cohorts.
- **Usability**: Responsive React UI across desktop and mobile viewports.
- **Data Integrity & Validation**: Frontend and backend validation, unique `(learner_id, batch_id, attendance_date)` constraint, single-active-batch enforcement, and non-overlapping leave checks.
- **Auditability**: Attendance corrections recorded in `attendance_audit_logs` and leave decisions recorded in `leave_approvals` with user and timestamp.

## 6. Attendance Calculation & Core Business Rules

- **Formula**:
  - `Countable Working Days = Present + Absent + Late`
  - `Attended Days = Present + Late`
  - `Attendance Percentage = (Attended Days / Countable Working Days) × 100`
  - **Approved Leave** and **Holidays** are excluded from countable working days; **Pending Leave** remains pending until decided.
- **Core Rules**:
  1. Every user has a unique email/login account; deactivated accounts cannot log in or use existing tokens.
  2. A learner can belong to only one active batch at a time; transfers close the prior assignment (`assigned_to`) to preserve history.
  3. Trainers can manage multiple batches; a batch can have multiple trainers.
  4. Attendance cannot be marked for inactive/unassigned learners, future dates, or academy holidays.
  5. Approved leave automatically updates attendance (`On Leave`, skipping holidays) and triggers learner notifications.

## 7. Project Acceptance Criteria

- Admin can manage batches, trainers, learners, assignments, holidays, and settings.
- Trainer can access only assigned batches, mark/correct daily attendance, and view assigned batch reports.
- Learner can view personal daily/monthly attendance, apply for/cancel leave, and view personal reports.
- Approved leave updates attendance and recalculates attendance percentage accurately.
- Unauthorized users receive `401`/`403` and cannot access restricted data; duplicate attendance and overlapping approved/pending leaves are prevented.

## 8. System & Software Requirements

### Runtime Prerequisites
- **Node.js** (with `npm`)
- **MySQL Server** (running locally on port `3306` by default)
- Modern web browser (Chrome, Edge, Firefox, or Safari)

### Backend Dependencies (`backend/package.json`)
- `express` (`^5.3.0`)
- `mysql2` (`^3.26.1`)
- `jsonwebtoken` (`^9.0.3`)
- `bcryptjs` (`^3.0.3`)
- `multer` (`^2.5.0`)
- `cors` (`^2.8.6`)
- `dotenv` (`^18.0.10`)
- Dev: `nodemon` (`^3.1.14`)

### Frontend Dependencies (`frontend/package.json`)
- `react` (`^19.3.1`)
- `react-dom` (`^19.3.1`)
- Dev: `vite` (`^8.4.0`), `@vitejs/plugin-react` (`^6.3.0`), `eslint` (`^10.15.0`)

### Quick Installation Commands
```powershell
# 1. Database setup
mysql -u root -p < backend/scripts/schema.sql
mysql -u root -p calibo_attendance < backend/scripts/seed.sql

# 2. Backend setup
cd backend
Copy-Item .env.example .env   # Configure DB_PASSWORD and JWT_SECRET
npm install
node scripts/setupPasswords.js
npm start

# 3. Frontend setup (new terminal)
cd frontend
npm install
npm run dev
```
