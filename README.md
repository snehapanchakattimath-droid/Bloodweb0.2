# LifeDrop – Blood Bank Management System

**Tagline:** *"Every Drop Counts. Every Life Matters."*

LifeDrop is a complete full-stack MERN (MongoDB, Express.js, React.js, Node.js) Blood Bank Management System connecting blood donors, patients, verified hospitals, and licensed blood banks through one centralized platform.

---

## Key Features

- **4 Role-Based Portals:** Donor, Patient, Hospital, and Admin dashboards with JWT + HTTP-only cookie authentication and strict role authorization.
- **Public Website:** Home, About Us, Smart Blood Finder, Become a Donor, Participating Blood Banks, Emergency Blood Request, Contact Us, FAQ, Login, Register, Forgot Password, and Reset Password.
- **Smart Blood Finder:** Filters verified, non-expired, available blood bank stock by blood group, component (Whole Blood, Packed Red Blood Cells, Platelets, Plasma), city, and blood bank, with preliminary compatibility assistance and clinical cross-matching disclaimers.
- **Emergency Blood Request Workflow:** Duplicate-protected request creation, automatic verified blood bank matching, privacy-preserving donor alerts, donor Accept/Decline responses with opt-in contact sharing, status timeline (`Pending`, `Under Review`, `Approved`, `Processing`, `Fulfilled`, `Rejected`, `Cancelled`), and atomic inventory deduction on fulfillment.
- **Blood Inventory & Audit Logs:** Batch-level tracking, expiry detection, low-stock alerts, expired stock removal, and `InventoryTransaction` audit trail.
- **Hospital Verification & Staff Roster:** Admin verification gate before institutional requests are enabled, plus hospital authorized staff management.
- **In-App Notifications & Analytics:** Notification bell with unread counts, mark-as-read actions, and Recharts analytics & shortage reports.

---

## Folder Structure

```text
lifedrop/
├── client/                 # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/     # Reusable UI, Smart Blood Finder, Request Form, Navbar, Footer
│   │   ├── context/        # AuthContext & NotificationContext
│   │   ├── hooks/          # useAuth, useNotifications
│   │   ├── layouts/        # PublicLayout & DashboardLayout
│   │   ├── pages/          # public/, donor/, patient/, hospital/, admin/
│   │   ├── routes/         # AppRoutes with ProtectedRoute
│   │   ├── services/       # Axios API client & modular API services
│   │   └── utils/          # Constants, compatibility helpers, formatters
│   └── .env.example
├── server/                 # Node.js + Express + Mongoose backend
│   ├── config/             # env, db, cors, multer
│   ├── controllers/        # Route controllers
│   ├── middleware/         # JWT auth, role authorization, Zod validation, error handler
│   ├── models/             # 11 Mongoose schemas
│   ├── routes/             # Modular REST API routes
│   ├── seeds/              # Demo data seeding script
│   ├── services/           # Business logic, matching, transactions, reports
│   ├── tests/              # Vitest + Supertest + MongoDB Memory Server tests
│   ├── utils/              # ApiError, asyncHandler, jwt, pagination, compatibility, transactions
│   ├── validators/         # Zod request validation schemas
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (LTS recommended)
- **MongoDB** (Local Community Server `mongodb://127.0.0.1:27017/lifedrop` or MongoDB Atlas connection URI)

---

## Environment Configuration

### 1. Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/lifedrop
JWT_SECRET=replace_with_strong_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
COOKIE_NAME=lifedrop_token
CLIENT_URL=http://localhost:5173
MAX_UPLOAD_SIZE_MB=5
```

### 2. Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_APP_NAME=LifeDrop
```

---

## Installation & Running

### 1. Install Dependencies
```bash
cd lifedrop/server
npm install

cd ../client
npm install
```

### 2. Seed Demo Data (Optional)
Ensure MongoDB is running, then run:
```bash
cd lifedrop/server
npm run seed
# Or reset and re-seed:
node seeds/seedDemoData.js --reset
```

Seeded demo accounts (password for all: `LifeDrop@2026`):
- **Admin:** `admin@lifedrop.demo`
- **Hospital (Verified):** `hospital@lifedrop.demo`
- **Hospital (Pending):** `pending.hospital@lifedrop.demo`
- **Patient:** `patient@lifedrop.demo`
- **Donor:** `donor@lifedrop.demo`

### 3. Start Backend & Frontend
In two terminals:
```bash
# Terminal 1 - Backend API (http://localhost:5000)
cd lifedrop/server
npm run dev

# Terminal 2 - Frontend Vite Dev Server (http://localhost:5173)
cd lifedrop/client
npm run dev
```

---

## Running Tests

Backend integration tests use `vitest`, `supertest`, and `mongodb-memory-server`:
```bash
cd lifedrop/server
npm test
```

Frontend production build check:
```bash
cd lifedrop/client
npm run build
```
