# Calibo AI Academy Attendance and Leave Tracking System

A responsive role-based attendance and leave management application built with React, Node.js/Express, JWT, and MySQL.

- **Live Website:** https://calibo-attendance-system-web.onrender.com/

## Roles & Key Features

- **Admin:** manage batches, trainers, learners (including **Bulk CSV Import**, **Single & Bulk Delete**, sequential `S.No`, and password reset), assignments, batch transfers, holidays, leave decisions, analytics charts, Audit Logs, and Academy settings.
- **Trainer:** view assigned batches, mark and correct daily attendance, review assigned leave requests, and generate batch reports.
- **Learner:** view personal dashboard and monthly attendance calendar, apply for Full/Half-Day leave with supporting document upload, track leave decisions, and receive notifications.
- **Reports & Exports:** Daily, Monthly, Batch-wise, and Individual Learner attendance reports with **Excel-safe CSV export** and **Printable PDF Report Export** (`Save as PDF`).

## Local Setup

### 1. Database

Import the all-in-one database script (creates `calibo_attendance`, all 14 tables, default settings, and initial sample records):

```powershell
mysql -u root -p < backend/scripts/calibo_attendance.sql
```

Or run the schema and seed scripts separately:

```powershell
mysql -u root -p < backend/scripts/schema.sql
mysql -u root -p calibo_attendance < backend/scripts/seed.sql
```

Optional — reset seeded user passwords anytime:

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

Update `backend/.env` with your local MySQL credentials and `JWT_SECRET`.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal. In local development, the frontend proxies `/api` requests to `http://localhost:5000`.

## Cloud Deployment (Render + TiDB Cloud)

The repository includes [render.yaml](render.yaml) for deploying the backend Web Service and frontend Static Site on Render alongside a MySQL-compatible **TiDB Cloud Starter** database:

1. **Database (TiDB Cloud):** Create a free Starter cluster, import [calibo_attendance.sql](backend/scripts/calibo_attendance.sql) in TiDB SQL Editor, and note your Host, Port (`4000`), User, and generated Password.
2. **Backend Web Service (Render, root `backend`):**
   - Build command: `npm install` | Start command: `npm start` | Health check: `/api/health`
   - Environment variables: `NODE_ENV=production`, `DB_HOST`, `DB_PORT=4000`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=calibo_attendance`, `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`, `JWT_SECRET`, and `CORS_ORIGIN` (set to your frontend URL with no trailing `/`).
3. **Frontend Static Site (Render, root `frontend`):**
   - Build command: `npm install && npm run build` | Publish directory: `dist`
   - Environment variable: `VITE_API_URL=https://<your-backend-service>.onrender.com/api`

*(Note: Free Render Web Services sleep after ~15 minutes of inactivity, so the first request after idle takes ~30–50 seconds to wake up.)*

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
- [Render Blueprint](render.yaml)
