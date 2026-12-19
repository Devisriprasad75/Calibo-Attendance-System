# Calibo AI Academy Attendance and Leave Tracking System

A responsive role-based attendance and leave management application built with React, Node.js/Express, JWT, and MySQL.

## Roles

- **Admin:** manage batches, trainers, learners, assignments, holidays, leave decisions, reports, and settings.
- **Trainer:** view assigned batches, mark attendance, review assigned leave requests, and generate batch reports.
- **Learner:** view attendance, apply for leave, track leave decisions, receive notifications, and export personal reports.

## Setup

### 1. Database

Import the all-in-one database script (creates `calibo_attendance`, all 14 tables, default settings, and demo data with ready-to-use hashed passwords):

```powershell
mysql -u root -p < backend/scripts/calibo_attendance.sql
```

Or run the schema and seed scripts separately:

```powershell
mysql -u root -p < backend/scripts/schema.sql
mysql -u root -p calibo_attendance < backend/scripts/seed.sql
```

Optional — reset demo user passwords back to defaults (`Admin@123`, `Trainer@123`, `Learner@123`, etc.) anytime:

```powershell
node backend/scripts/setupPasswords.js
```

Apply additional migrations if upgrading an existing database:

```powershell
mysql -u root -p calibo_attendance < backend/scripts/migrations/001_attendance_unique_key.sql
mysql -u root -p calibo_attendance < backend/scripts/migrations/002_academy_settings.sql
mysql -u root -p calibo_attendance < backend/scripts/migrations/003_correction_window_and_reset_tokens.sql
```

### 2. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm start
```

Update `backend/.env` with the local MySQL credentials.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The frontend expects the backend at `http://localhost:5000/api`.

## Validation

Backend tests:

```powershell
cd backend
npm test
```

Frontend checks:

```powershell
cd frontend
npm run lint
npm run build
```

## API documentation

See [openapi.yaml](docs/openapi.yaml).

## Architecture and requirements

- [Requirements specification](docs/requirements.md)
- [Project documentation and BRD traceability](docs/project-documentation.md)
- [Architecture and data model](docs/architecture.md)
- [Use case, DFD, and screen wireframes](docs/diagrams-and-wireframes.md)
- [Database schema](backend/scripts/schema.sql)
