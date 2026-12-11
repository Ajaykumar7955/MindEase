# MindEase — AI-Powered Student Mental Wellness & Personal Pattern Intelligence

MindEase is a full-stack student mental wellness and personal pattern intelligence SaaS platform built with React, Vite, Tailwind CSS, Express.js, Supabase PostgreSQL, and Resend.

> **Important Note:** MindEase is a self-reflection and personal pattern analytics tool for college students. It does not diagnose, treat, or predict medical or mental health conditions.

---

## Technology Stack

- **Frontend:** React 18, JavaScript, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, Framer Motion
- **Backend:** Node.js, Express.js, REST API, JWT (`jsonwebtoken`) in HTTP-only cookies, `bcryptjs`, Zod validation, `pdfkit` PDF reporting
- **Database:** Supabase PostgreSQL (`@supabase/supabase-js`) with Foreign Keys, Constraints, Triggers, Indexes, and Row Level Security (RLS)
- **Email Delivery:** Resend API (`resend`) for email verification OTPs and password reset codes

---

## Core Features

1. **Authentication & Security:** Signup with email OTP verification via Resend, secure login with HTTP-only JWT access & refresh cookies, token rotation, logout, forgot/reset password, rate limiting, and protected routes.
2. **Daily Wellness Check-In:** Log mood (1–5), stress (1–5), energy (1–5), sleep duration, academic load, stress triggers, and optional journal notes—editable anytime.
3. **Early Stress Pattern Forecasting:** Personal baseline calculation, anomaly/trend detection, workload-vs-wellness correlation, cautious 5-day trajectory chart, confidence indicator, and plain-English explainability.
4. **Adaptive AI Recommendation Engine:** Personalized 2-, 5-, and 10-minute student activities across 8 wellness categories that learn from helpful/not-helpful feedback and avoid repeating unhelpful items.
5. **Smart Academic Load Intelligence:** Exams, assignments, projects, presentations, placement tests, and technical interviews with monthly/weekly calendars, 48-hour overlap detection, busy-week flagging, and scheduling tips.
6. **Personal Wellness Digital Twin:** Interactive sliders (sleep, study hours, break frequency, physical activity, workload) projecting mood, stress, energy, and balance deltas with scenario saving and side-by-side comparison.
7. **Privacy-First Personal Data Vault:** Category-level record counts, individual record deletion, full JSON/CSV/PDF wellness report export, password change, notification preferences, wipe-data, and permanent account deletion.
8. **Real-Life Wellness Challenge Engine:** Optional daily and weekly challenges across 7 categories with progress tracking, organic achievement badges, reflection notes, and zero penalties for skipping.

---

## Project Structure

```text
Mindease/
├── backend/
│   ├── src/
│   │   ├── config/         # env, Supabase client, Resend client
│   │   ├── controllers/    # REST route handlers
│   │   ├── middleware/     # auth, error handling, rate limiters, Zod validation
│   │   ├── routes/         # Express routers
│   │   ├── services/       # Auth, analytics, forecasting, recommendations, twin, privacy, challenges
│   │   ├── utils/          # AppError, crypto, JWT cookies, math helpers
│   │   ├── validators/     # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/              # Automated unit & end-to-end API tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI & Daily Check-In Modal
│   │   ├── context/        # AuthContext & ToastContext
│   │   ├── layouts/        # Responsive Sidebar + Mobile Bottom Nav layout
│   │   ├── pages/          # Landing, Auth pages, and 8 main app sections
│   │   ├── services/       # Axios client with refresh interceptor & API wrappers
│   │   ├── styles/         # Tailwind styles
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   └── 002_seed_challenges.sql
│   └── supabase_schema.sql
├── PROJECT_DOCUMENTATION.md
└── README.md
```

---

## Setup & Running Locally

### 1. Configure Supabase Database

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Run the complete schema and challenge seeds from `supabase/supabase_schema.sql` (or run `supabase/migrations/001_initial_schema.sql` followed by `supabase/migrations/002_seed_challenges.sql`).
4. Copy your **Project URL** and **Service Role Key** from **Project Settings → API**.

### 2. Configure Resend Email

1. Create an account and API key at [Resend](https://resend.com/).
2. For local testing you can use `RESEND_FROM_EMAIL=MindEase <onboarding@resend.dev>` (note: Resend sandbox mode sends to your verified account email until a custom domain is verified).

### 3. Configure Environment Variables

**Backend (`backend/.env`):**

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

RESEND_API_KEY=re_your_resend_api_key
RESEND_FROM_EMAIL=MindEase <onboarding@resend.dev>

JWT_ACCESS_SECRET=replace-with-long-random-access-secret-min-32-chars
JWT_REFRESH_SECRET=replace-with-long-random-refresh-secret-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

**Frontend (`frontend/.env`):**

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=/api
```

*(Using `/api` leverages Vite's dev proxy to `http://localhost:5000`, keeping HTTP-only cookies on the same origin in local development; or set `http://localhost:5000/api` for separate origins.)*

### 4. Install Dependencies & Start Servers

```bash
# Terminal 1 — Backend
cd backend
npm install
npm run dev

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Verification & Testing

```bash
# Run backend unit & end-to-end API tests
cd backend
npm test

# Build frontend production bundle
cd frontend
npm run build
```

