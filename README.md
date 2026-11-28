# SmartAttend – Student Attendance Management System

> **Tagline:** Smart Attendance. Better Academic Management.  
> **Tech Stack:** MongoDB, Express.js, React 18 (Vite), Node.js (MERN) with Tailwind CSS, Lucide Icons, Recharts, and JWT Authentication.

---

## 1. Executive Summary

**SmartAttend** is a production-quality, enterprise-grade attendance management and academic compliance platform designed for universities, colleges, and educational departments. It unifies three core academic personas—**Administrators**, **Faculty Teachers**, and **Students**—into one seamless, secure, and reactive system.

### Core Highlights:
- **Role-Based Access Control (RBAC):** Strict Express backend middleware and client route guards ensuring zero unauthorized horizontal or vertical privilege escalations.
- **Bulk Attendance Marking Grid:** Fast, full-class attendance marking interface with 1-click presets ("Mark All Present", "Mark All Absent"), atomic persistence via MongoDB `bulkWrite`, and duplicate record prevention via unique compound indexes.
- **Server-Enforced 24-Hour Edit Restriction:** Teachers can edit attendance only within 24 hours of lecture creation; thereafter, sessions are strictly locked and can only be unlocked by administrators.
- **Mathematical Shortage Recovery Calculator:** Computes exact consecutive lecture counts ($x = \lceil \frac{M \cdot T - P}{1 - M} \rceil$) needed to restore attendance $\ge 75\%$.
- **Automated Shortage Alerts & Nodemailer Integration:** Instant alert notifications with automatic duplicate suppression and background scheduled daily scans using `node-cron`.
- **Comprehensive Reports & CSV Export:** Dynamic date-filtered subject and student attendance reports with 1-click RFC-compliant CSV export using `json2csv`.
- **Premium SaaS UI/UX:** Inspired by Linear, Vercel, and Stripe with dark/light theme switching, responsive layouts, circular progress rings, and interactive Recharts visualizations.

---

## 2. Demo Login Credentials

For quick evaluation, sample accounts have been seeded with realistic lecture history and diverse attendance rates. You can also use the **1-Click Demo Account Buttons** on the login page.

| Role | Name | Institutional Email | Password | Notable Attributes |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Dr. Sarah Jenkins | `admin@smartattend.edu` | `Password@123` | Full admin rights, curriculum & faculty management, session unlock, analytics |
| **Teacher 1** | Prof. Alan Turing | `prof.alan@smartattend.edu` | `Password@123` | Assigned to **CS301** (Data Structures) & **CS302** (DBMS) |
| **Teacher 2** | Dr. Grace Hopper | `dr.grace@smartattend.edu` | `Password@123` | Assigned to **IT401** (Cloud Computing) & **CS304** (Operating Systems) |
| **Student** | Alice Smith | `alice.smith@smartattend.edu` | `Password@123` | High attendance standing (~95%) |
| **Student** | Charlie Davis | `charlie.davis@smartattend.edu` | `Password@123` | Warning shortage standing (~65%) with recovery calculator |
| **Student** | Diana Prince | `diana.prince@smartattend.edu` | `Password@123` | Critical shortage in IT401 (~40%) |

---

## 3. Project Directory Structure

The project has been organized into a clean, concise, and non-bloated structure:

```
Student Attendance Management System/
├── package.json                      # Root workspace scripts & orchestrator
├── .env.example                      # Root environment configuration template
├── .gitignore                        # Standard Git ignore rules
├── README.md                         # Full documentation & deployment blueprint
├── sample-csv/                       # Ready-to-use CSV files for testing
│   ├── sample_students.csv           # Sample student roster for bulk import
│   └── sample_enrollments.csv        # Sample student roll numbers for subject enrollment
│
├── server/                           # Backend API (Node.js & Express)
│   ├── package.json                  # Server dependencies & scripts
│   ├── server.js                     # Express app setup, CORS, DB connection & cron init
│   ├── .env                          # Server environment variables
│   ├── config/                       # System configuration
│   ├── middleware/
│   │   ├── auth.js                   # JWT verification, RBAC & teacher ownership checks
│   │   └── upload.js                 # Multer memory storage for CSV uploads
│   ├── models/
│   │   ├── User.js                   # Users schema (Admin, Teacher, Student)
│   │   ├── Subject.js                # Curriculum subjects & minAttendancePct
│   │   ├── Enrollment.js             # Unique compound index { studentId, subjectId }
│   │   ├── ClassSession.js           # Lecture sessions & lock metadata
│   │   └── Attendance.js             # Unique compound index { sessionId, studentId }
│   ├── controllers/
│   │   ├── authController.js         # Login, JWT issuing, password management
│   │   ├── adminController.js        # Analytics, Student/Teacher/Subject/Enrollment CRUD & CSV imports
│   │   ├── sessionController.js      # Class sessions, 24h edit window & bulkWrite attendance
│   │   ├── attendanceController.js   # Student self view, shortage calculation & email alerts
│   │   └── reportController.js       # Aggregated reporting & CSV export
│   ├── routes/
│   │   └── apiRoutes.js              # Centralized modular REST router
│   ├── services/
│   │   ├── emailService.js           # Nodemailer shortage alert dispatcher with duplicate cache
│   │   └── cronService.js            # Node-cron daily 8:00 AM shortage scanner
│   └── scripts/
│       ├── seed.js                   # Database seed script (Admin, Teachers, Students, Sessions)
│       └── testEndpoints.js          # Automated end-to-end API integration tests
│
└── client/                           # Frontend (React 18, Vite & Tailwind CSS)
    ├── package.json                  # Client dependencies & build scripts
    ├── vite.config.js                # Vite build config with /api reverse proxy
    ├── tailwind.config.js            # Custom color palette & dark mode configuration
    ├── postcss.config.js             # PostCSS plugins
    ├── index.html                    # HTML entry point with Inter typography
    ├── vercel.json                   # Vercel SPA client rewrite configuration
    ├── public/
    │   └── _redirects                # Netlify SPA routing rewrite rule
    └── src/
        ├── main.jsx                  # React DOM root entry
        ├── App.jsx                   # Central routing & role-based protected route guards
        ├── index.css                 # Tailwind base styles & subtle scrollbars
        ├── context/
        │   └── AuthContext.jsx       # Auth state, persistent login & dark/light theme provider
        ├── services/
        │   └── api.js                # Axios client with JWT interceptor & typed API methods
        ├── components/
        │   ├── Layout.jsx            # Responsive sidebar, navigation, role indicator & topbar
        │   └── UI.jsx                # StatCard, Modal, Badge, Button, CircularProgress & Spinner
        └── pages/
            ├── LoginPage.jsx         # Modern SaaS login page with 1-click demo accounts
            ├── AdminDashboard.jsx    # Complete admin portal: overview, CRUD, enrollments, reports & alerts
            ├── TeacherDashboard.jsx  # Faculty portal: subjects, class sessions & bulk marking grid
            └── StudentDashboard.jsx  # Student portal: circular gauge, subject table & shortage calculator
```

---

## 4. Attendance Calculation & Recovery Logic

### 4.1 Attendance Percentage Formula
$$\text{Attendance Percentage} = \left( \frac{\text{Present Classes}}{\text{Present Classes} + \text{Absent Classes}} \right) \times 100$$
- **Present:** Counts as attended (numerator & denominator).
- **Absent:** Counts as missed (denominator only).
- **Authorized Leave:** **Excluded** from the denominator to ensure fair academic standing.
- **Zero Records:** Displays `N/A`.

### 4.2 Consecutive Recovery Lecture Calculation
When a student's attendance falls below the minimum required threshold $M = \frac{\text{minAttendancePct}}{100}$ (default $0.75$), the system calculates the exact minimum consecutive lectures $x$ that must be attended:
$$\frac{P + x}{T + x} \ge M \implies x(1 - M) \ge M \cdot T - P \implies x = \left\lceil \frac{M \cdot T - P}{1 - M} \right\rceil$$
*Where:*  
- $P$ = Current Present count  
- $T$ = Current eligible lectures ($P + A$)  
- $M$ = Subject required ratio (e.g. $0.75$)  

*Example:* A student has $P = 4, A = 3 \implies T = 7$. Current attendance is $57.14\%$.  
$$x = \left\lceil \frac{0.75 \times 7 - 4}{0.25} \right\rceil = \left\lceil \frac{5.25 - 4}{0.25} \right\rceil = \left\lceil \frac{1.25}{0.25} \right\rceil = 5 \text{ consecutive lectures!}$$

---

## 5. REST API Documentation

### 5.1 Authentication
- `POST /api/auth/login` – Authenticate user and receive JWT.
- `GET /api/auth/me` – Fetch currently authenticated user profile.
- `PUT /api/auth/change-password` – Update user account password.

### 5.2 Admin Operations
- `GET /api/admin/overview` – Overall metrics, 14-day trend line chart data, distribution pie chart.
- `GET /api/students` – Paginated student roster with search & department/semester filtering.
- `POST /api/students` – Create a single student profile.
- `POST /api/students/import-csv` – Multipart CSV upload to import students in bulk.
- `PUT /api/students/:id` – Update student details or active status.
- `DELETE /api/students/:id` – Remove student along with enrollment and attendance records.
- `GET /api/teachers` – List faculty members with assigned subject workload.
- `POST /api/teachers` – Create teaching faculty account.
- `PUT /api/teachers/:id` – Update faculty profile.
- `DELETE /api/teachers/:id` – Delete faculty member (enforces reassignment safety check).
- `GET /api/subjects` – List subjects with assigned faculty and enrollment counts.
- `POST /api/subjects` – Create subject with custom minimum attendance percentage.
- `PUT /api/subjects/:id` – Update subject details.
- `DELETE /api/subjects/:id` – Delete subject (prevents deletion if attendance history exists).
- `GET /api/subjects/:id/students` – List students enrolled in a subject.
- `POST /api/subjects/:id/enroll` – Enroll an individual student by roll number.
- `POST /api/subjects/:id/enroll/csv` – Bulk enroll students via CSV.
- `DELETE /api/subjects/:id/enroll/:studentId` – Unenroll student from a subject.

### 5.3 Class Sessions & Bulk Attendance
- `POST /api/sessions` – Teacher schedules a lecture session (Date, Period, Topic).
- `GET /api/sessions` – Filter sessions by subject and date range (with 24h status flag).
- `GET /api/sessions/:id` – Fetch session details with enrolled student attendance states.
- `PUT /api/sessions/:id/attendance` – Bulk submit attendance records using MongoDB `bulkWrite` (enforces 24h edit window).
- `PUT /api/sessions/:id/unlock` – Admin-only endpoint to unlock locked sessions.
- `PUT /api/sessions/:id/lock` – Lock session manually.

### 5.4 Student & Shortage Alerts
- `GET /api/students/me/attendance` – Student self-dashboard: percentages, absent dates, and consecutive recovery count.
- `GET /api/alerts/shortage` – Admin/Teacher view of all students below threshold.
- `GET /api/alerts/me` – Current student's shortage notices.
- `POST /api/alerts/send-email` – Trigger Nodemailer warning email to student.

### 5.5 Reports & CSV Export
- `GET /api/reports/subject/:id` – JSON report with sessions conducted, average %, and student breakdown.
- `GET /api/reports/subject/:id/export.csv` – Download formatted CSV report with meaningful headers.
- `GET /api/reports/student/:id` – Student transcript report across all enrolled subjects.

---

## 6. Installation & Local Development

### 6.1 Prerequisites
- Node.js (v18 or v20+)
- npm
- MongoDB (Local instance running at `mongodb://127.0.0.1:27017` OR MongoDB Atlas connection string)

### 6.2 Setup Instructions

1. **Clone or enter the project directory:**
   ```bash
   cd "Student Attendance Management System"
   ```

2. **Configure Environment Variables:**
   A default `server/.env` is included. If using MongoDB Atlas or custom SMTP, edit `server/.env`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/smartattend
   JWT_SECRET=smartattend_super_secret_jwt_key_2026_secure
   CLIENT_URL=http://localhost:5173
   
   # Optional SMTP credentials (if omitted, email alerts log to console safely)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=
   SMTP_PASS=
   EMAIL_FROM="SmartAttend Alerts" <alerts@smartattend.edu>
   ```

3. **Install Dependencies:**
   ```bash
   npm run install:all
   ```
   *(Or individually: `npm install --prefix server` and `npm install --prefix client`)*

4. **Seed the Database:**
   ```bash
   npm run seed
   ```
   *Populates 1 Admin, 2 Teachers, 10 Students, 4 Subjects, enrollments, 24 lecture sessions, and 215 attendance entries.*

5. **Start Frontend & Backend:**
   In two separate terminals:
   - **Terminal 1 (Backend API):**
     ```bash
     npm run server
     ```
     *Backend starts at `http://localhost:5000`*
   - **Terminal 2 (Frontend Client):**
     ```bash
     npm run client
     ```
     *Frontend opens at `http://localhost:5173`*

---

## 7. Automated Testing Results

The backend includes a comprehensive integration test suite (`server/scripts/testEndpoints.js`). Running:
```bash
node server/scripts/testEndpoints.js
```
Yields the following verified test outputs:
```
--- 1. Testing Health Endpoint ---
Health: 200 { status: 'healthy', app: 'SmartAttend API', database: 'connected' }

--- 2. Testing Admin Login ---
Admin Login: 200 true Role: admin

--- 3. Testing Teacher Login ---
Teacher Login: 200 true Role: teacher

--- 4. Testing Student Login ---
Student Login: 200 true Role: student

--- 5. Testing RBAC Security: Student accessing Admin route ---
Student -> Admin Overview Status: 403 Forbidden: 'student' role is not permitted to perform this action.

--- 6. Testing Admin Overview Stats ---
Overview Stats: { students: 10, teachers: 2, subjects: 4, classes: 24, overallPct: 77.95, shortageCases: 7 }

--- 7. Testing Student Attendance Percentage & Shortage ---
Student Overall Pct: 65%
Enrolled Subjects count: 4
 - [CS301] 57.14% (Min: 75%) | Shortage: true | Consecutive needed: 5
 - [CS302] 100% (Min: 75%) | Shortage: false | Consecutive needed: 0
 - [CS304] 50% (Min: 75%) | Shortage: true | Consecutive needed: 4
 - [IT401] 50% (Min: 80%) | Shortage: true | Consecutive needed: 7

--- 8. Testing Shortage Alerts Endpoint ---
Shortage alerts count: 13
Top Shortage Alert: Diana Prince in IT401 (40%, deficit: 40%, needed: 11)

--- All Automated Backend Tests Passed! ---
```

---

## 8. Deployment Blueprint

### 8.1 Database (MongoDB Atlas)
1. Create a free cluster (M0) on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a Database User with read/write credentials.
3. In Network Access, add `0.0.0.0/0` (Allow access from anywhere for cloud deployment).
4. Copy the connection string: `mongodb+srv://<username>:<password>@cluster0.mongodb.net/smartattend?retryWrites=true&w=majority`.

### 8.2 Backend (Render or Railway)
1. Push repository to GitHub.
2. In [Render](https://render.com), create a **New Web Service** pointing to your repository.
3. Configure settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
4. Set Environment Variables:
   - `MONGO_URI`: *(Your MongoDB Atlas connection URI)*
   - `JWT_SECRET`: *(A secure random secret key)*
   - `JWT_EXPIRY`: `7d`
   - `CLIENT_URL`: *(Your frontend deployed URL, e.g., https://smartattend.vercel.app)*
   - `NODE_ENV`: `production`

### 8.3 Frontend (Vercel or Netlify)
1. In [Vercel](https://vercel.com), import the Git repository.
2. Configure settings:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Set Environment Variable:
   - `VITE_API_URL`: `https://your-backend-service.onrender.com/api`
4. SPA routing rewrites are pre-configured via `client/vercel.json` and `client/public/_redirects` to prevent 404 errors on page reload.

---

## 9. License

This project is licensed under the MIT License. Developed for academic excellence and seamless institutional attendance administration.
