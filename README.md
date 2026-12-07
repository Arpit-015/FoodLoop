# FoodLoop — Food Waste Redistribution Platform

FoodLoop is a full-stack web application that connects food donors (restaurants, hotels, college canteens, hostels, and event organizers) with verified NGOs, food receivers, and volunteers to redistribute edible surplus food safely instead of wasting it.

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router, Axios, Tailwind CSS, Lucide React, Recharts, Leaflet (`react-leaflet`) with OpenStreetMap, Socket.IO Client
- **Backend**: Node.js, Express.js, Socket.IO, Helmet, `express-rate-limit`, `express-validator`, Multer v2 (with Cloudinary & local upload fallback)
- **Database**: MongoDB with Mongoose (`2dsphere` GeoJSON geospatial indexes, partial unique indexes, atomic conditional updates)
- **Authentication & Security**: JWT (`jsonwebtoken`), `bcryptjs`, role-based authorization middleware, verified-organization gates, rate limiting, and CORS configuration

---

## Folder Structure

```text
foodloop/
├── package.json              # Root convenience scripts
├── README.md
├── server/
│   ├── .env.example
│   ├── app.js                # Express app setup (middleware, routes, static uploads)
│   ├── server.js             # HTTP server + Socket.IO + DB startup & graceful shutdown
│   ├── config/               # env.js, db.js (MONGODB_URI or USE_MEMORY_DB), socket.js
│   ├── constants/            # domain.js (roles, 10 donation statuses, categories, safety disclaimer)
│   ├── controllers/          # auth, user, donation, request, delivery, volunteer, notification, review, report, admin, analytics
│   ├── middleware/           # auth, errorHandler, rateLimiter, upload, validate
│   ├── models/               # User, Donation, DonationRequest, Delivery, Notification, Review, Report
│   ├── routes/               # Express route definitions for all 11 /api/* namespaces
│   ├── services/             # matchingService, expirationService, notificationService, uploadService
│   ├── utils/                # jwt, statusTransitions
│   ├── scripts/seed.js       # Idempotent demo seed script
│   └── tests/                # phase1.test.js, phase2.test.js (Node test runner + Supertest)
└── client/
    ├── .env.example
    ├── vite.config.js        # Dev proxy to http://localhost:5000
    ├── tailwind.config.js
    └── src/
        ├── context/          # AuthContext, ToastContext
        ├── services/         # api.js (Axios + media resolver), socket.js
        ├── components/       # common, maps (Leaflet), donations, dashboard (Sidebar, Recharts, Modals)
        └── pages/            # Landing, Discover, DonationDetail, Login, Register, Profile, Role Dashboards
```

---

## Setup & Installation

### 1. Prerequisites
- **Node.js** v18+ (tested on v24.21.0)
- **MongoDB**: Either a local MongoDB instance / MongoDB Atlas URI **or** `USE_MEMORY_DB=true` in `server/.env` (uses `mongodb-memory-server` persisted in `server/.local-db` so you can run immediately without a separate MongoDB installation).
- *Windows PowerShell note*: If PowerShell execution policy blocks `npm.ps1`, run `npm.cmd` instead of `npm` (or use Command Prompt).

### 2. Backend Setup (`foodloop/server`)
```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\foodloop\server
npm.cmd install
copy .env.example .env
```
Edit `server/.env`:
- Set a strong random `JWT_SECRET` (at least 16+ characters).
- Either set `MONGODB_URI` with `USE_MEMORY_DB=false`, **or** keep `USE_MEMORY_DB=true` for zero-install embedded local MongoDB.

Seed the demo database:
```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\foodloop\server
npm.cmd run seed
```

Start the backend API server (`http://localhost:5000`):
```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\foodloop\server
npm.cmd run dev
```

### 3. Frontend Setup (`foodloop/client`)
Open a second terminal:
```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\foodloop\client
npm.cmd install
copy .env.example .env
npm.cmd run dev
```
Open `http://localhost:5173` in your browser.

---

## Local-Only Demo Credentials (Created by `seed.js`)

| Role | Email | Password | Status |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@foodloop.local` | `Admin@123` | Verified |
| **Donor** | `donor@foodloop.local` | `Donor@123` | Verified (`Spice Garden Restaurant`) |
| **NGO / Receiver** | `ngo@foodloop.local` | `Ngo@123` | Verified (`Hope Meals Foundation`) |
| **Volunteer** | `volunteer@foodloop.local` | `Volunteer@123` | Verified (`Arjun Kumar`) |
| **Pending Donor** | `pending.donor@foodloop.local` | `Donor@123` | Pending Admin Verification |
| **Pending NGO** | `pending.ngo@foodloop.local` | `Ngo@123` | Pending Admin Verification |

---

## Key Features & Safety Architecture

- **Lifecycle State Machine**: Enforces valid transitions across `available`, `requested`, `reserved`, `accepted`, `assigned`, `picked_up`, `delivered`, `rejected`, `cancelled`, and `expired`.
- **Race-Condition Prevention**: Uses atomic conditional updates (`findOneAndUpdate` with `remainingQuantity >= approvedQuantity` and `status: 'open', volunteer: null`) plus partial unique indexes to prevent double-booking and over-claiming.
- **Food Safety Transparency**: Captures preparation time, consume-before deadline, allergens, storage conditions, and donor declarations. Automatically expires overdue listings (`expireOverdueDonations`) so expired food cannot be requested. Explicitly states that software cannot certify food safety and requires handoff inspection by donor and receiver.
- **Explainable Smart Matching**: Scores eligible listings (0–100) using normalized Distance (35%), Quantity Fit (25%), Deadline Suitability (25%), and Food Preference (15%) with full explanations and non-bypassable safety gates.

---

## API Overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/change-password`
- `GET/PATCH /api/users/profile`, `PATCH /api/users/organization`, `GET /api/users/:id/public`
- `GET /api/donations`, `GET /api/donations/featured`, `GET /api/donations/matches`, `GET /api/donations/my`, `GET/POST/PATCH/DELETE /api/donations/:id`, `PATCH /api/donations/:id/cancel`
- `POST /api/requests`, `GET /api/requests/my`, `GET /api/requests/incoming`, `PATCH /api/requests/:id/respond`, `PATCH /api/requests/:id/cancel`, `PATCH /api/requests/:id/confirm-receipt`
- `GET /api/deliveries/available`, `GET /api/deliveries/my`, `GET /api/deliveries/:id`, `POST /api/deliveries/:id/accept`, `PATCH /api/deliveries/:id/donor-pickup-confirm`, `PATCH /api/deliveries/:id/status`, `POST /api/deliveries/:id/proof`
- `GET /api/volunteers/dashboard`, `PATCH /api/volunteers/availability`, `GET /api/volunteers/nearby`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `POST /api/reviews`, `GET /api/reviews/user/:userId`, `GET /api/reviews/donation/:donationId`
- `POST /api/reports`, `GET /api/reports/my`
- `GET/PATCH /api/admin/users`, `/api/admin/donations`, `/api/admin/requests`, `/api/admin/deliveries`, `/api/admin/reports`
- `GET /api/analytics/public`, `GET /api/analytics/overview`

---

## Running Automated Tests

```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\foodloop\server
npm.cmd test
```
Runs integration tests in `server/tests/phase1.test.js` and `server/tests/phase2.test.js` against an isolated in-memory MongoDB instance.
