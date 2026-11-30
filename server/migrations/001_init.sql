-- مُبين | المخطط التأسيسي لقاعدة البيانات (PostgreSQL)

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'learner'
    check (role in ('learner','admin','reviewer','facilitator','impact','partner')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions(user_id);

create table profiles (
  user_id uuid primary key references users(id) on delete cascade,
  age_group text,
  education text,
  goals text[] not null default '{}',
  confidence int check (confidence between 1 and 5),
  skills text[] not null default '{}',
  daily_minutes int check (daily_minutes between 5 and 60),
  interests text[] not null default '{}',
  recommended_track text,
  onboarded_at timestamptz,
  updated_at timestamptz not null default now()
);

create table consents (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('terms','voice_recording','community_share','research')),
  granted boolean not null,
  created_at timestamptz not null default now()
);
create index consents_user_idx on consents(user_id, kind, created_at desc);

-- القياس: بصمتي اللغوية (قبلي / بعدي)
create table assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('pre','post')),
  form text not null,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index assessments_user_idx on assessments(user_id, started_at);

create table assessment_scores (
  assessment_id uuid not null references assessments(id) on delete cascade,
  dimension text not null check (dimension in ('reading','listening','speaking','writing','accuracy','interaction')),
  score numeric(5,2),
  status text not null check (status in ('measured','pending_review','unmeasured')),
  method text check (method in ('auto','ai_assisted','human')),
  detail jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  reviewed_by uuid references users(id) on delete set null,
  primary key (assessment_id, dimension)
);

create table assessment_responses (
  id bigserial primary key,
  assessment_id uuid not null references assessments(id) on delete cascade,
  item_id text not null,
  dimension text not null,
  response jsonb not null,
  correct boolean,
  created_at timestamptz not null default now(),
  unique (assessment_id, item_id)
);

-- التسجيلات الصوتية: خاصة، بموافقة صريحة، قابلة للحذف
create table recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  context text not null,
  ref_id text,
  mime text not null,
  data bytea not null,
  duration_sec numeric(6,1),
  review_status text not null default 'pending' check (review_status in ('pending','reviewed')),
  review_score numeric(5,2),
  review_note text,
  reviewed_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index recordings_user_idx on recordings(user_id);

-- المسارات والوحدات (قابلة للإدارة)
create table tracks (
  id text primary key,
  name text not null,
  subtitle text not null,
  description text not null,
  status text not null default 'expansion' check (status in ('active','expansion')),
  sort int not null default 0
);

create table units (
  id text primary key,
  track_id text not null references tracks(id) on delete cascade,
  sort int not null default 0,
  title text not null,
  objective text not null,
  minutes int not null default 10,
  mastery_threshold int not null default 80,
  content jsonb not null,
  status text not null default 'draft' check (status in ('draft','pilot','approved','archived')),
  review_note text,
  reviewed_by uuid references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index units_track_idx on units(track_id, sort);

create table unit_attempts (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  unit_id text not null references units(id) on delete cascade,
  mode text not null default 'learn' check (mode in ('learn','review')),
  score int not null,
  passed boolean not null,
  answers jsonb not null,
  created_at timestamptz not null default now()
);
create index unit_attempts_user_idx on unit_attempts(user_id, created_at);

create table unit_progress (
  user_id uuid not null references users(id) on delete cascade,
  unit_id text not null references units(id) on delete cascade,
  status text not null check (status in ('in_progress','mastered')),
  best_score int not null default 0,
  attempts int not null default 0,
  mastered_at timestamptz,
  review_interval_days int not null default 0,
  next_review_at timestamptz,
  task_response text,
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_id)
);

-- سجل النشاط: أساس السلسلة والنقاط والهدف اليومي والتقرير الأسبوعي
create table activity_log (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  ref text,
  minutes numeric(6,2) not null default 0,
  points int not null default 0,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_user_idx on activity_log(user_id, created_at);

-- مختبر المحاكاة
create table sim_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  scenario_id text not null,
  mode text not null check (mode in ('ai','demo')),
  transcript jsonb not null default '[]',
  evaluation jsonb,
  passed boolean,
  status text not null default 'open' check (status in ('open','evaluated')),
  created_at timestamptz not null default now(),
  evaluated_at timestamptz
);
create index sim_user_idx on sim_attempts(user_id, created_at);

-- الرفيق اللغوي
create table assistant_messages (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index assistant_user_idx on assistant_messages(user_id, created_at);

create table review_flags (
  id bigserial primary key,
  kind text not null check (kind in ('assistant','sim','exercise')),
  ref_id text not null,
  user_id uuid references users(id) on delete cascade,
  reason text not null,
  excerpt text,
  status text not null default 'open' check (status in ('open','resolved')),
  resolution text,
  resolved_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- القاعدة المعرفية المراجعة (RAG)
create table kb_entries (
  id text primary key,
  title text not null,
  topic text not null,
  body text not null,
  example text,
  source text not null,
  status text not null default 'pilot' check (status in ('pilot','reviewed','archived')),
  updated_at timestamptz not null default now()
);

-- روافد
create table resources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner text not null,
  url text,
  license text not null default 'غير محدد — بانتظار التحقق',
  level text not null default 'جميع المستويات',
  skills text[] not null default '{}',
  category text not null,
  audience text not null default 'عام',
  purpose text not null default '',
  content_type text not null,
  description text not null default '',
  review_status text not null default 'needs_verification'
    check (review_status in ('verified','needs_verification','rejected')),
  review_note text,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- مُبين المجتمعي
create table programs (
  id text primary key,
  name text not null,
  summary text not null,
  practice text not null,
  output text not null,
  phase text not null check (phase in ('pilot','expansion')),
  sort int not null default 0
);

create table partner_programs (
  user_id uuid not null references users(id) on delete cascade,
  program_id text not null references programs(id) on delete cascade,
  primary key (user_id, program_id)
);

create table groups (
  id uuid primary key default gen_random_uuid(),
  program_id text not null references programs(id) on delete cascade,
  name text not null,
  facilitator_id uuid references users(id) on delete set null,
  capacity int not null default 10,
  created_at timestamptz not null default now()
);

create table group_members (
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table events (
  id uuid primary key default gen_random_uuid(),
  program_id text not null references programs(id) on delete cascade,
  group_id uuid references groups(id) on delete set null,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  location text not null,
  capacity int not null default 20,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table event_registrations (
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  status text not null default 'registered' check (status in ('registered','attended','cancelled')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table field_tasks (
  id text primary key,
  week int not null,
  program_id text not null references programs(id),
  title text not null,
  description text not null,
  evidence text not null,
  criteria text[] not null default '{}'
);

create table evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  task_id text references field_tasks(id) on delete set null,
  event_id uuid references events(id) on delete set null,
  body text not null,
  file_name text,
  file_mime text,
  file_data bytea,
  share_consent boolean not null default false,
  status text not null default 'submitted' check (status in ('submitted','approved','needs_revision')),
  rating int check (rating between 1 and 5),
  feedback text,
  reviewed_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index evidence_user_idx on evidence(user_id);

create table facilitator_ratings (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  facilitator_id uuid not null references users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (user_id, facilitator_id)
);

create table volunteer_hours (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  program_id text references programs(id) on delete set null,
  hours numeric(5,1) not null check (hours > 0 and hours <= 24),
  description text not null,
  verified_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table surveys (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null default 'satisfaction',
  score int not null check (score between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
