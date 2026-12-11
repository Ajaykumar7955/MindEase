-- Seed Wellness Challenges across all 7 categories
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

