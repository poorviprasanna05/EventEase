# EventEase — Smart College-Wide Event Scheduling, Venue Management & Monitoring System

EventEase is a full-stack **MERN** web application built to streamline campus event scheduling, prevent venue & scheduling clashes, verify authorized students by USN, enforce club approvals, and provide live read-only monitoring for college management.

---

## Key Features

- **Smart Venue Scheduling & 15-Minute Buffer**:
  - Different venues can run events simultaneously by default.
  - Consecutive events in the **same venue** require at least a **15-minute preparation gap** before and after existing confirmed events.
  - Optional **College-Wide Exclusive** flag allows major campus-wide events (e.g., Convocation) to block overlapping slots across all venues when explicitly enabled.
  - Cancelled events release their slots immediately while preserving historical records.
  - Conflicting bookings return `409 Conflict` with conflicting event details and an **earliest available suggested time slot** (clickable in the UI).
  - All timestamps are stored as UTC `Date` objects in MongoDB and processed/displayed consistently in **`Asia/Kolkata` (`IST`)**.
- **Concurrency & Transaction Safety**:
  - Multi-document MongoDB **ACID transactions** paired with `BookingLock` documents and automatic `WriteConflict` / `TransientTransactionError` retries serialize simultaneous event bookings and last-seat student registrations.
- **USN-Verified Student Onboarding & Explore-Only Clubs**:
  - Students must verify their USN against the Main Admin's authorized `StudentRecords` directory before creating an EventEase account.
  - Students can **explore approved clubs** and **register for confirmed events** (with backend duplicate, capacity, deadline, and personal schedule-overlap protection)—students never "join" clubs.
- **Club Coordinator Studio**:
  - Clubs register publicly and remain blocked from logging in until approved by Main Admin.
  - Approved coordinators manage their own club profile, upload event posters (validated with Multer 2.x + image magic-byte inspection), create/edit/cancel their own club's events, and inspect participant lists.
- **In-App Notification System**:
  - Real-time notification feed & unread badge in the top navigation for event registrations, registration cancellations, event updates, event cancellations, and club approval status updates.
- **Read-Only Executive Monitoring**:
  - Principal, Dean, HOD, and DHOD accounts (provisioned only by Main Admin) have a strictly read-only monitoring dashboard with live KPIs, Recharts analytics, and multi-filter event logs.

---

## Technology Stack

- **Frontend (`frontend/`)**: React 18, Vite, React Router v6, Tailwind CSS, Axios, Lucide React, Recharts, React Hook Form, Zod, Vitest + React Testing Library.
- **Backend (`backend/`)**: Node.js, Express.js, MongoDB Atlas, Mongoose ODM, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Multer 2.x, Helmet, `express-rate-limit`, Luxon, Vitest + Supertest + `mongodb-memory-server`.

---

## Folder Structure

```text
EventEase/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── vitest.config.js
│   ├── uploads/posters/             # Validated uploaded event posters
│   ├── src/
│   │   ├── app.js                   # Express app, Helmet, CORS, rate limiters, routes
│   │   ├── server.js                # MongoDB connection & HTTP server entrypoint
│   │   ├── config/                  # env.js (Zod), db.js, upload.js (Multer 2.x)
│   │   ├── constants/roles.js       # Roles, statuses, 15-min buffer, Asia/Kolkata
│   │   ├── models/                  # User, StudentRecord, Club, Venue, Event, Registration, Notification, BookingLock
│   │   ├── middleware/              # auth.js, rbac.js, rateLimiter.js, validate.js, errorHandler.js
│   │   ├── validators/              # Zod request validators
│   │   ├── services/                # scheduling, event, registration, notification, monitoring, auth, admin, club, venue
│   │   ├── controllers/             # Express route handlers
│   │   ├── routes/                  # /api/v1/* routers
│   │   ├── utils/                   # timezone.js, transaction.js, jwt.js, password.js, ApiError.js
│   │   └── scripts/
│   │       ├── createMainAdmin.js   # Secure CLI bootstrap for initial Main Admin
│   │       └── seedData.js          # Isolated non-destructive demo seed script
│   └── tests/                       # Vitest + Supertest + MongoMemoryReplSet tests
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── api/                     # Axios client + JWT interceptors + endpoint helpers
        ├── context/AuthContext.jsx  # Session state & /auth/me hydration
        ├── constants/roles.js       # Role labels & default routes
        ├── components/
        │   ├── ui/                  # Button, Card, Badge, Input, Select, Textarea, Modal, Alert, LoadingState, EmptyState
        │   ├── layout/              # TopNav, NotificationBell, AppLayout, ProtectedRoute
        │   └── domain/              # EventCard, EventFormModal, ConflictFeedback, ParticipantsModal, CancelEventModal
        ├── pages/
        │   ├── HomePage.jsx
        │   ├── auth/                # LoginPage, StudentRegisterPage, ClubRegisterPage
        │   ├── student/             # DiscoverEventsPage, EventDetailsPage, ExploreClubsPage, MyRegistrationsPage
        │   ├── club/                # ClubWorkspacePage
        │   ├── admin/               # AdminConsolePage + Clubs, Venues, Students, Users tabs
        │   └── monitoring/          # ManagementDashboardPage (Recharts + read-only monitor)
        └── tests/                   # Vitest + React Testing Library tests
```

---

## Prerequisites & Installation

1. **Node.js** `v20+` (verified with `v24.13.0`) and **npm**.
2. **MongoDB Atlas** account (free M0 cluster works — **Replica Set is required** for MongoDB multi-document ACID transactions; Atlas provides this by default).

Install dependencies in both `backend` and `frontend`:

```powershell
cd backend
npm install

cd ../frontend
npm install
```

---

## Environment Variables Setup

### 1. Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your values (never commit `.env` to Git):

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

# MongoDB Atlas Replica Set connection string
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/eventease?retryWrites=true&w=majority

# Minimum 32-character random secret
JWT_SECRET=your_long_random_jwt_secret_at_least_32_characters_long
JWT_EXPIRES_IN=1d

# Used ONLY when running `npm run create-admin`
INITIAL_ADMIN_NAME=System Main Admin
INITIAL_ADMIN_EMAIL=admin@eventease.edu
INITIAL_ADMIN_PASSWORD=StrongAdminPassword@2026!

# Used ONLY when running `npm run seed`
DEMO_ACCOUNT_PASSWORD=DemoUserPass@2026!
```

### 2. Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

---

## Secure Main Admin Creation

Public Main Admin registration is **disabled**. Create the initial Main Admin account securely via the CLI script inside `backend/`:

```powershell
cd backend
npm run create-admin
```

- Reads `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, and `INITIAL_ADMIN_PASSWORD` from `backend/.env`.
- Enforces strong password complexity and hashes with `bcryptjs` (`12` salt rounds).
- Refuses to create a duplicate Main Admin if one already exists.

---

## Demo Data Setup (Optional for College Demonstrations)

The isolated seed script [seedData.js](file:///c:/Users/poorv/OneDrive/Desktop/EventEase/backend/src/scripts/seedData.js) creates realistic sample data **without overwriting or deleting any existing records**.

1. Set `DEMO_ACCOUNT_PASSWORD` in `backend/.env` (must meet strong password rules: 8+ chars, upper, lower, number, symbol).
2. Run the seed command:

```powershell
cd backend
npm run seed
```

3. To safely remove **only** the tagged demo records (`@demo.eventease.edu`, `1MS23DEMO*`, `[Demo] ...`) and re-seed fresh demo data (without touching real data):

```powershell
cd backend
node src/scripts/seedData.js --reset-demo
```

### Seeded Demo Accounts (Email Identifiers)
*(All demo accounts use the password you set in `DEMO_ACCOUNT_PASSWORD` in `backend/.env`.)*

| Role | Email | Notes |
| :--- | :--- | :--- |
| **Principal** | `principal@demo.eventease.edu` | Read-only monitoring dashboard |
| **Dean** | `dean@demo.eventease.edu` | Read-only monitoring dashboard |
| **CSE HOD** | `hod.cse@demo.eventease.edu` | Read-only monitoring dashboard |
| **ECE DHOD** | `dhod.ece@demo.eventease.edu` | Read-only monitoring dashboard |
| **Approved Club Coordinator (AI & ML)** | `coord.aiml@demo.eventease.edu` | Manage AI Club & events |
| **Approved Club Coordinator (Robotics)** | `coord.robotics@demo.eventease.edu` | Manage Robotics Club & events |
| **Approved Club Coordinator (Literary)** | `coord.literary@demo.eventease.edu` | Manage Literary Club & events |
| **Pending Club Coordinator (CyberSec)** | `coord.cyber@demo.eventease.edu` | Login blocked until Main Admin approves |
| **Registered Students** | `student.aarav@demo.eventease.edu` (USN `1MS23DEMO01`) | Also `priya`, `rohan`, `ananya` (`02`–`04`) |
| **Unclaimed Authorized USNs** | `1MS23DEMO05`, `1MS23DEMO06` | Ready to test 2-step Student Sign Up |

---

## Running the Application

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**:
```powershell
cd backend
npm run dev
```

**Terminal 2 — Frontend UI (`http://localhost:5173`)**:
```powershell
cd frontend
npm run dev
```

---

## Testing & Build Commands

### Backend Integration & Concurrency Tests
Uses `mongodb-memory-server` (`MongoMemoryReplSet`) so real MongoDB ACID transactions, write-conflict retries, and scheduling rules run locally without altering your Atlas database:

```powershell
cd backend
npm test
```

### Frontend Component & Permission Tests + Production Build
```powershell
cd frontend
npm test
npm run build
```

---

## User Roles & Permissions Matrix

| Capability | Main Admin | Club Coordinator (Approved) | Student | Principal / Dean / HOD / DHOD |
| :--- | :---: | :---: | :---: | :---: |
| Create/Edit/Cancel **Any** Event | Yes | Own Club Only | No | No (Read-Only) |
| Manage Own Club Profile | No | Yes | No | No |
| Approve / Reject / Deactivate Clubs | Yes | No | No | No |
| Manage Venues & Student USN Directory | Yes | No | No | No |
| Provision Management Accounts | Yes | No | No | No |
| Explore Approved Clubs | Yes | Yes | Yes (Explore Only) | Yes |
| Register / Cancel Own Event Seat | No | No | Yes | No |
| Executive Monitoring Dashboard & Charts | Yes | No | No | Yes (Read-Only) |
| In-App Notifications (Own Account) | Yes | Yes | Yes | Yes |
- **College-Wide Event Capacity**:
  - A maximum of two confirmed events can run simultaneously across all venues.
  - A third overlapping event is rejected with a clear conflict message.