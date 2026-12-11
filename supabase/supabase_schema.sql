-- =============================================================================
-- MindEase – AI-Powered Student Mental Wellness & Personal Pattern Intelligence
-- Complete Supabase PostgreSQL Schema, Constraints, Indexes, RLS & Seed Data
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Trigger helper to keep updated_at current
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  institution TEXT,
  major TEXT,
  academic_year TEXT,
  notification_preferences JSONB NOT NULL DEFAULT '{"email_digest": true, "stress_alerts": true, "academic_reminders": true, "challenge_reminders": true}'::jsonb,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Wellness Check-ins
CREATE TABLE IF NOT EXISTS public.wellness_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL DEFAULT CURRENT_DATE,
  mood SMALLINT NOT NULL CHECK (mood BETWEEN 1 AND 5),
  stress SMALLINT NOT NULL CHECK (stress BETWEEN 1 AND 5),
  energy SMALLINT NOT NULL CHECK (energy BETWEEN 1 AND 5),
  sleep_hours NUMERIC(4,2) NOT NULL CHECK (sleep_hours >= 0 AND sleep_hours <= 24),
  academic_load SMALLINT NOT NULL DEFAULT 3 CHECK (academic_load BETWEEN 1 AND 5),
  stress_triggers TEXT[] NOT NULL DEFAULT '{}',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_user_checkin_date UNIQUE (user_id, checkin_date)
);

-- 3. Journal Entries
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkin_id UUID REFERENCES public.wellness_checkins(id) ON DELETE SET NULL,
  title TEXT,
  content TEXT NOT NULL CHECK (char_length(trim(content)) >= 1),
  tags TEXT[] NOT NULL DEFAULT '{}',
  mood_snapshot SMALLINT CHECK (mood_snapshot BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Academic Events
CREATE TABLE IF NOT EXISTS public.academic_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  category TEXT NOT NULL CHECK (category IN (
    'examination',
    'assignment',
    'project',
    'presentation',
    'placement_test',
    'technical_interview',
    'other'
  )),
  due_date TIMESTAMPTZ NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  estimated_hours NUMERIC(5,2) NOT NULL DEFAULT 2 CHECK (estimated_hours >= 0 AND estimated_hours <= 200),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Recommendations
CREATE TABLE IF NOT EXISTS public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'stress_management',
    'better_sleep',
    'relaxation',
    'time_management',
    'mindfulness',
    'physical_activity',
    'social_connection',
    'study_breaks'
  )),
  duration_minutes SMALLINT NOT NULL CHECK (duration_minutes IN (2, 5, 10)),
  description TEXT NOT NULL,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  reason TEXT NOT NULL,
  relevance_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested', 'completed', 'dismissed')),
  helpful BOOLEAN,
  feedback_note TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Wellness Challenges Catalog
CREATE TABLE IF NOT EXISTS public.wellness_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'sleep_improvement',
    'physical_activity',
    'relaxation',
    'mindfulness',
    'digital_wellness',
    'social_connection',
    'study_life_balance'
  )),
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly')),
  description TEXT NOT NULL,
  target_count SMALLINT NOT NULL DEFAULT 1 CHECK (target_count >= 1 AND target_count <= 30),
  estimated_minutes SMALLINT NOT NULL DEFAULT 10 CHECK (estimated_minutes >= 1 AND estimated_minutes <= 180),
  badge_name TEXT NOT NULL,
  badge_icon TEXT NOT NULL DEFAULT 'sparkles',
  gentle_tip TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. User Challenges
CREATE TABLE IF NOT EXISTS public.user_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.wellness_challenges(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'skipped')),
  progress_count SMALLINT NOT NULL DEFAULT 0 CHECK (progress_count >= 0),
  target_count SMALLINT NOT NULL DEFAULT 1 CHECK (target_count >= 1),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  helpful BOOLEAN,
  reflection_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Wellness Scenarios (Digital Twin)
CREATE TABLE IF NOT EXISTS public.wellness_scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  description TEXT,
  inputs JSONB NOT NULL,
  baseline_snapshot JSONB NOT NULL,
  projected_outcomes JSONB NOT NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Email Verification Codes (OTP & Password Reset)
CREATE TABLE IF NOT EXISTS public.email_verification_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts SMALLINT NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Refresh Tokens
CREATE TABLE IF NOT EXISTS public.refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip_address TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_checkins_user_date ON public.wellness_checkins(user_id, checkin_date DESC);
CREATE INDEX IF NOT EXISTS idx_journal_user_created ON public.journal_entries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_academic_user_due ON public.academic_events(user_id, due_date ASC);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_created ON public.recommendations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_activity ON public.recommendations(user_id, activity_key);
CREATE INDEX IF NOT EXISTS idx_user_challenges_user_status ON public.user_challenges(user_id, status);
CREATE INDEX IF NOT EXISTS idx_scenarios_user_created ON public.wellness_scenarios(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_user_purpose ON public.email_verification_codes(user_id, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON public.refresh_tokens(user_id, expires_at DESC);

-- Triggers for updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'wellness_checkins',
    'journal_entries',
    'academic_events',
    'recommendations',
    'wellness_challenges',
    'user_challenges',
    'wellness_scenarios',
    'email_verification_codes',
    'refresh_tokens'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();', tbl, tbl);
  END LOOP;
END $$;

-- Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "profiles_self_select" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "checkins_owner_all" ON public.wellness_checkins
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "journal_owner_all" ON public.journal_entries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "academic_owner_all" ON public.academic_events
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "recommendations_owner_all" ON public.recommendations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "challenges_catalog_read" ON public.wellness_challenges
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "user_challenges_owner_all" ON public.user_challenges
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "scenarios_owner_all" ON public.wellness_scenarios
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "otp_owner_select" ON public.email_verification_codes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "refresh_tokens_owner_select" ON public.refresh_tokens
  FOR SELECT USING (auth.uid() = user_id);

-- Schema & Table Privileges for Supabase Roles
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, service_role;

-- Seed Challenges
INSERT INTO public.wellness_challenges (
  slug, title, category, frequency, description, target_count, estimated_minutes, badge_name, badge_icon, gentle_tip
) VALUES
  (
    'screen-free-wind-down',
    'Avoid screens for 15 minutes before sleeping',
    'digital_wellness',
    'daily',
    'Step away from phones, laptops, and bright screens 15 minutes prior to bedtime to help your mind unwind.',
    1,
    15,
    'Digital Sunset',
    'moon',
    'Try placing your charger across the room and listening to calm audio or reading a few pages.'
  ),
  (
    'consistent-bedtime-rhythm',
    'Maintain a consistent bedtime',
    'sleep_improvement',
    'weekly',
    'Aim to start your sleep routine within a 45-minute window on 5 days this week.',
    5,
    15,
    'Sleep Guardian',
    'bed',
    'Consistency matters more than perfection. Even 3 nights helps stabilize your energy rhythm.'
  ),
  (
    'mindful-10-min-walk',
    'Take a 10-minute walk outdoors',
    'physical_activity',
    'daily',
    'Step outside between lectures or study blocks for a relaxed 10-minute walk without rushing.',
    1,
    10,
    'Fresh Air Explorer',
    'footprints',
    'Notice three things you see or hear outside to give your study brain a genuine reset.'
  ),
  (
    'post-study-decompression',
    'Take a break after studying',
    'study_life_balance',
    'daily',
    'Follow a focused study session with at least 10 minutes of intentional rest away from your desk.',
    1,
    10,
    'Balanced Scholar',
    'coffee',
    'Short recovery breaks improve retention and lower end-of-day mental fatigue.'
  ),
  (
    'one-positive-reflection',
    'Write down one positive experience',
    'mindfulness',
    'daily',
    'Note one small moment, conversation, or win from today that felt grounding or meaningful.',
    1,
    5,
    'Gratitude Keeper',
    'sparkles',
    'It does not need to be big — finishing a tough reading or enjoying a warm drink counts.'
  ),
  (
    'connect-with-friend',
    'Spend time with friends or peers',
    'social_connection',
    'weekly',
    'Share a meal, coffee, or relaxed conversation with a friend or classmate twice this week.',
    2,
    20,
    'Community Anchor',
    'users',
    'Social connection is one of the strongest buffers against academic overload.'
  ),
  (
    'box-breathing-reset',
    'Practice 5-minute deep relaxation breathing',
    'relaxation',
    'daily',
    'Slow your breathing rhythm with 4-4-4-4 box breathing or gentle shoulder relaxation.',
    1,
    5,
    'Calm Navigator',
    'wind',
    'Drop your shoulders and unclench your jaw as you exhale slowly.'
  ),
  (
    'active-movement-week',
    'Gentle movement 4 times this week',
    'physical_activity',
    'weekly',
    'Engage in 15+ minutes of stretching, yoga, cycling, or walking four times across the week.',
    4,
    15,
    'Vitality Builder',
    'activity',
    'Pick movement that feels restorative rather than exhausting.'
  ),
  (
    'night-time-study-cutoff',
    'Set a gentle evening study cutoff',
    'study_life_balance',
    'weekly',
    'Close academic tabs at least 30 minutes before sleep on 4 evenings this week.',
    4,
    30,
    'Boundary Setter',
    'shield',
    'Write tomorrow''s top 2 tasks on paper so your mind does not have to hold them overnight.'
  )
ON CONFLICT (slug) DO NOTHING;

