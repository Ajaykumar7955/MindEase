# MindEase — Technical & Architectural Documentation

## 1. System Architecture

MindEase follows a clean three-tier REST architecture:

1. **Presentation Layer (React + Vite + Tailwind CSS):**
   - Responsive SaaS shell (`AppLayout`) with desktop sidebar and mobile bottom navigation + full navigation drawer.
   - Recharts visualizations for mood/stress/sleep/energy rhythms, 5-day forecast bands, weekly academic load bars, and Digital Twin scenario comparisons.
   - Axios HTTP client (`withCredentials: true`) with automatic single-flight JWT refresh token rotation.

2. **Application & Intelligence Layer (Node.js + Express.js):**
   - **Security Middleware:** `helmet`, strict CORS credentials allowlist, `express-rate-limit`, `cookie-parser`, Zod schema validation, and `authenticate` middleware verifying HTTP-only access JWTs.
   - **Domain Services:** Pure statistical & rule-weighted JavaScript engines in `backend/src/services/` operating strictly on the authenticated user's Supabase records.

3. **Data & Isolation Layer (Supabase PostgreSQL):**
   - 10 normalized relational tables with UUID primary keys, `ON DELETE CASCADE` foreign keys, `CHECK` constraints, `updated_at` triggers, performance indexes, and Row Level Security (`ENABLE ROW LEVEL SECURITY`) policies.

---

## 2. Database Schema Summary (`supabase/supabase_schema.sql`)

| Table | Purpose | Key Constraints |
| :--- | :--- | :--- |
| `profiles` | Student identity, hashed password, verification flag, preferences | Unique `email`, `char_length(full_name) >= 2` |
| `wellness_checkins` | Daily mood, stress, energy, sleep, load, triggers | `UNIQUE (user_id, checkin_date)`, ranges `1..5` & `0..24` |
| `journal_entries` | Personal reflections linked optionally to check-ins | Foreign key to `profiles` and `wellness_checkins` |
| `academic_events` | Exams, assignments, projects, interviews, deadlines | Enumerated `category` and `priority`, `progress 0..100` |
| `recommendations` | Generated activities, steps, explainability reason, feedback | `duration_minutes IN (2, 5, 10)`, `helpful` boolean |
| `wellness_challenges` | Seeded catalog across 7 wellness categories | Unique `slug`, `frequency IN ('daily', 'weekly')` |
| `user_challenges` | User participation, progress count, reflections | `status IN ('active', 'completed', 'paused', 'skipped')` |
| `wellness_scenarios` | Saved Digital Twin inputs, baseline snapshot, projections | JSONB snapshots scoped by `user_id` |
| `email_verification_codes` | Hashed 6-digit OTPs for verification & password reset | `expires_at`, `attempts <= max_attempts`, `used_at` |
| `refresh_tokens` | Hashed refresh JWTs supporting rotation & revocation | Unique `token_hash`, `revoked_at`, `expires_at` |

---

## 3. REST API Endpoints

### Authentication (`/api/auth`)
- `POST /register` — Create unverified profile, hash password (`bcrypt` 12 rounds), send 6-digit OTP via Resend.
- `POST /verify-otp` — Validate OTP (expiry & max 5 attempts), activate account, issue HTTP-only JWT cookies.
- `POST /resend-otp` — Invalidate prior unused OTP and issue fresh code.
- `POST /login` — Verify password & verification status, issue HTTP-only access (15m) & refresh (7d) cookies.
- `POST /refresh` — Validate & rotate refresh token in `refresh_tokens`, issue fresh cookie pair.
- `POST /logout` — Revoke refresh token and clear cookies.
- `POST /forgot-password` — Issue `password_reset` OTP via Resend.
- `POST /reset-password` — Verify OTP, update password hash, revoke active sessions.
- `GET /me` & `PATCH /profile` — Retrieve and update authenticated student profile.

### Wellness & Analytics (`/api/wellness`)
- `GET /dashboard` — Aggregated authenticated dashboard payload.
- `POST /checkins` — Upsert daily wellness check-in + optional linked journal entry.
- `GET /checkins`, `PATCH /checkins/:id`, `DELETE /checkins/:id` — Manage check-ins.
- `GET /analytics` — Baselines, 7-day averages, OLS linear slopes, z-score anomalies, Pearson correlations.
- `GET /journals`, `POST /journals` — Private journal reflections.

### Early Stress Pattern Forecasting (`/api/forecast`)
- `GET /` — Full baseline, detected pattern combinations, historical co-occurrence matching, 5-day forecast series, confidence indicator, and data sufficiency message.
- `GET /patterns` — Detected pattern summary and anomalies.

### Adaptive AI Recommendations (`/api/recommendations`)
- `GET /` — Today's recommendations, personalized suggestions, completed activities, helpful activities, history.
- `POST /generate` — Generate ranked 2/5/10-minute recommendations filtered optionally by duration or category.
- `PATCH /:id/feedback` — Mark completed/dismissed and submit `helpful` (`true`/`false`) + note.

### Academic Load Intelligence (`/api/academic`)
- `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` — Full academic event management.
- `GET /analysis` — Remaining prep hours, 48-hour overlap detection, 6-week workload buckets, busy-week flags, scheduling tips.

### Personal Wellness Digital Twin (`/api/digital-twin`)
- `GET /profile` — Recorded baseline snapshot, correlations, and saved scenarios.
- `POST /simulate` — Run transparent simulation for sleep, study hours, break frequency, physical activity, and academic load.
- `GET /scenarios`, `POST /scenarios`, `POST /scenarios/compare`, `DELETE /scenarios/:id` — Manage & compare scenarios.

### Wellness Challenges (`/api/challenges`)
- `GET /` — Personalized catalog, daily/weekly lists, active challenges, history, organic badges.
- `POST /start`, `PATCH /:id/progress`, `POST /:id/feedback` — Non-punitive challenge tracking and reflections.

### Privacy Vault (`/api/privacy`)
- `GET /overview` — Exact counts and records across all 7 user data categories.
- `GET /export/json`, `GET /export/csv`, `GET /export/pdf` — Complete portable data exports (`pdfkit` PDF generation).
- `DELETE /records/:category/:id` — Granular record deletion scoped by `req.user.id`.
- `DELETE /wellness-data` — Wipe all wellness, academic, recommendation, challenge, scenario, and journal records.
- `POST /change-password` — Verified password update & session revocation.
- `POST /delete-account` — Password-verified permanent account deletion.

---

## 4. Analytical & Statistical Methodology

- **Personal Baseline & Trends:** Arithmetic mean, sample standard deviation, Ordinary Least Squares (OLS) linear regression slopes over recent 7–14 check-ins, and Pearson correlation coefficients (`sleepVsStress`, `sleepVsMood`, `workloadVsStress`).
- **Early Stress Pattern Forecasting:** Evaluates sleep deficits against personal baseline, upward stress slope, upcoming 7-day academic prep hours, and scans the user's own historical check-in transitions to surface how often similar combinations preceded elevated stress (`>= 4/5`). Results include confidence tiers (`insufficient` < 3, `low` 3–6, `moderate` 7–13, `high` 14+) and a non-diagnostic disclaimer.
- **Adaptive Recommendation Learning:** Scores activities across all 8 categories using recent state signals plus positive reinforcement (`+1.5` category weight) for helpful feedback and automatic suppression of activities marked unhelpful (`>= 2` times or within the last 7 days).
- **Digital Twin Simulation:** Blends the user's empirical Pearson correlation magnitudes (weighted up to 70% as sample size reaches 20 check-ins) with bounded student wellness priors, displaying exact per-factor mood, stress, and energy deltas transparently.

