# SkillBridge (NexaMentor) — Backend API

RESTful API for the **SkillBridge (NexaMentor)** tutor booking platform, built with **Node.js**, **Express 5**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

---

## Live Links & Repositories

- **Live Server (Railway):** https://skillbridgebackend-production-19ba.up.railway.app
- **Live Client (Vercel):** https://skill-bridge-client-pi.vercel.app
- **Server GitHub:** https://github.com/GreenerAsraf/skillBridge_backend
- **Client GitHub:** https://github.com/GreenerAsraf/skillBridge_client

---

## Core Architecture & Features

- **Authentication & RBAC (`src/middlewares/auth.ts`, `src/lib/auth.ts`):**
  - Dual support for **JWT** (`jsonwebtoken`) and **Google OAuth** (`better-auth` with `prismaAdapter`).
  - `authMiddleware(...requiredRoles)` verifies the token/session, checks live `status` (`BLOCKED` users are rejected with `403`), and enforces role-based access (`STUDENT`, `TUTOR`, `ADMIN`).
- **Booking & Double-Booking Prevention (`src/modules/Booking/booking.service.ts`):**
  - Validates date and time range (`startTime < endTime`) and rejects overlapping `PENDING`/`CONFIRMED` bookings for the same tutor with `409 Conflict`.
  - Role-enforced status transitions (`STUDENT` -> `CANCELLED`, `TUTOR` -> `COMPLETED`, `ADMIN` -> any).
- **SSLCommerz Payment Integration (`src/modules/Payment/payment.service.ts`):**
  - Initiates sandbox payment sessions using the tutor's server-side `hourlyPrice`.
  - Handles `success`, `fail`, `cancel`, and `ipn` callbacks and atomically updates `Payment` + `Bookings` inside `prisma.$transaction`.
- **Tutor Search, Filter, Sort & Pagination (`src/modules/tutor/tutor.service.ts`):**
  - Server-side filtering by `searchTerm`, `categoryId`, `minPrice`, `maxPrice`, `rating`, sorting (`price-asc`, `price-desc`, `rating-desc`), and `page`/`limit` pagination.
- **Validation & Security:**
  - `zod` request validation (`validateRequest`), `helmet`, `compression`, `express-rate-limit`, and `cors`.

---

## Environment Variables

Create a `.env` file in the backend root (and configure in Railway):

```env
DATABASE_URL="postgresql://..."
PORT=5000
JWT_SECRET="your_jwt_secret"
BETTER_AUTH_SECRET="your_better_auth_secret"
BETTER_AUTH_URL="https://skillbridgebackend-production-19ba.up.railway.app"
FRONTEND_URL="https://skill-bridge-client-pi.vercel.app"
BACKEND_URL="https://skillbridgebackend-production-19ba.up.railway.app"
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
SSLCOMMERZ_STORE_ID="your_store_id"
SSLCOMMERZ_STORE_PASSWORD="your_store_password"
SSLCOMMERZ_LIVE="false"
```

---

## Token Storage & Design Decision

- **Token Storage:** Email/password logins issue a signed JWT stored on the client in `localStorage` and sent via `Authorization: Bearer <token>`, while Google OAuth uses `better-auth` `httpOnly` cookies (`SameSite=None; Secure` in production). This supports cross-origin deployment between Vercel and Railway cleanly.
- **Key Design Decision:** Bookings start as `PENDING` and are only promoted to `CONFIRMED` inside a Prisma database transaction (`prisma.$transaction`) triggered by the server-side SSLCommerz callback/IPN, ensuring payment integrity and preventing race-condition double bookings.

---

## Local Setup

```bash
npm install
npx prisma generate
npm run dev
```
