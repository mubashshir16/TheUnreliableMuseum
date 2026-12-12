-- ============================================================================
-- The Unreliable Museum — Phase 2 Initial PostgreSQL Schema
-- Target: Supabase PostgreSQL 15+ with pgvector prepared for Phase 3
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- ----------------------------------------------------------------------------
-- Enum Types
-- ----------------------------------------------------------------------------
do $$ begin
  create type exhibition_role as enum ('curator', 'contributor', 'visitor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type exhibition_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type submission_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type claim_status as enum ('agreed', 'disputed', 'unknown');
exception when duplicate_object then null; end $$;

do $$ begin
  create type contradiction_type as enum ('direct', 'temporal', 'spatial', 'omission');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Shared Updated-At Trigger Function
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  display_name text,
  avatar_url text,
  bio text,
  default_role exhibition_role not null default 'visitor',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_email on public.profiles (email);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile when a Supabase Auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      split_part(coalesce(new.email, 'visitor'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. exhibitions
-- ----------------------------------------------------------------------------
create table if not exists public.exhibitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(trim(title)) >= 3),
  subtitle text,
  description text not null,
  curatorial_note text,
  event_date text,
  event_timestamp timestamptz,
  location text,
  category text not null default 'Memory',
  cover_image_path text,
  cover_image_url text,
  status exhibition_status not null default 'draft',
  is_demo boolean not null default false,
  divergence_score integer not null default 0 check (divergence_score >= 0 and divergence_score <= 100),
  created_by uuid not null references public.profiles(id) on delete cascade,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exhibitions_slug on public.exhibitions (slug);
create index if not exists idx_exhibitions_status on public.exhibitions (status);
create index if not exists idx_exhibitions_created_by on public.exhibitions (created_by);
create index if not exists idx_exhibitions_category on public.exhibitions (category);

drop trigger if exists trg_exhibitions_updated_at on public.exhibitions;
create trigger trg_exhibitions_updated_at
  before update on public.exhibitions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. exhibition_members
-- ----------------------------------------------------------------------------
create table if not exists public.exhibition_members (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role exhibition_role not null default 'contributor',
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default timezone('utc', now()),
  unique (exhibition_id, user_id)
);

create index if not exists idx_exhibition_members_exhibition on public.exhibition_members (exhibition_id);
create index if not exists idx_exhibition_members_user on public.exhibition_members (user_id);

-- ----------------------------------------------------------------------------
-- 4. invitations
-- ----------------------------------------------------------------------------
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  token text not null unique,
  email text,
  role exhibition_role not null default 'contributor' check (role in ('curator', 'contributor')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  accepted_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  max_uses integer not null default 1 check (max_uses >= 1),
  use_count integer not null default 0 check (use_count >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_invitations_exhibition on public.invitations (exhibition_id);
create index if not exists idx_invitations_token on public.invitations (token);

-- ----------------------------------------------------------------------------
-- 5. testimonies
-- ----------------------------------------------------------------------------
create table if not exists public.testimonies (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  witness_name text not null,
  witness_role text,
  perspective_label text,
  summary text,
  content text not null check (char_length(trim(content)) >= 10),
  source_ref text,
  reliability_note text,
  status submission_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  current_version integer not null default 1 check (current_version >= 1),
  embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_testimonies_exhibition_status on public.testimonies (exhibition_id, status);
create index if not exists idx_testimonies_author on public.testimonies (author_id);

drop trigger if exists trg_testimonies_updated_at on public.testimonies;
create trigger trg_testimonies_updated_at
  before update on public.testimonies
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. testimony_versions (Memory Evolution foundation)
-- ----------------------------------------------------------------------------
create table if not exists public.testimony_versions (
  id uuid primary key default gen_random_uuid(),
  testimony_id uuid not null references public.testimonies(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  content text not null,
  summary text,
  edited_by uuid references public.profiles(id) on delete set null,
  change_note text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (testimony_id, version_number)
);

create index if not exists idx_testimony_versions_testimony on public.testimony_versions (testimony_id, version_number desc);

-- ----------------------------------------------------------------------------
-- 7. evidence
-- ----------------------------------------------------------------------------
create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  testimony_id uuid references public.testimonies(id) on delete set null,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  evidence_type text not null check (evidence_type in ('photograph', 'pdf', 'document', 'audio', 'transcript')),
  storage_bucket text not null default 'exhibition-evidence',
  storage_path text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  original_filename text not null,
  checksum_sha256 text,
  metadata jsonb not null default '{}'::jsonb,
  ai_observations jsonb not null default '{}'::jsonb,
  status submission_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  display_order integer not null default 0,
  embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_evidence_exhibition_status on public.evidence (exhibition_id, status);
create index if not exists idx_evidence_uploader on public.evidence (uploaded_by);
create index if not exists idx_evidence_testimony on public.evidence (testimony_id);

drop trigger if exists trg_evidence_updated_at on public.evidence;
create trigger trg_evidence_updated_at
  before update on public.evidence
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. claims (Phase 3 AI Contradiction Engine)
-- ----------------------------------------------------------------------------
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  claim_text text not null,
  status claim_status not null default 'unknown',
  confidence numeric(4, 3) check (confidence >= 0 and confidence <= 1),
  topic text,
  ai_model text,
  ai_metadata jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_claims_exhibition_status on public.claims (exhibition_id, status);

drop trigger if exists trg_claims_updated_at on public.claims;
create trigger trg_claims_updated_at
  before update on public.claims
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. claim_sources
-- ----------------------------------------------------------------------------
create table if not exists public.claim_sources (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims(id) on delete cascade,
  testimony_id uuid references public.testimonies(id) on delete cascade,
  evidence_id uuid references public.evidence(id) on delete cascade,
  excerpt text not null,
  stance text not null check (stance in ('supports', 'contradicts', 'uncertain')),
  timestamp_offset_sec numeric(10, 2),
  page_number integer,
  created_at timestamptz not null default timezone('utc', now()),
  check (testimony_id is not null or evidence_id is not null)
);

create index if not exists idx_claim_sources_claim on public.claim_sources (claim_id);
create index if not exists idx_claim_sources_testimony on public.claim_sources (testimony_id);
create index if not exists idx_claim_sources_evidence on public.claim_sources (evidence_id);

-- ----------------------------------------------------------------------------
-- 10. contradictions
-- ----------------------------------------------------------------------------
create table if not exists public.contradictions (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  claim_a_id uuid not null references public.claims(id) on delete cascade,
  claim_b_id uuid not null references public.claims(id) on delete cascade,
  contradiction_type contradiction_type not null default 'direct',
  explanation text not null,
  severity numeric(4, 3) not null default 0.5 check (severity >= 0 and severity <= 1),
  ai_generated boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  check (claim_a_id <> claim_b_id)
);

create index if not exists idx_contradictions_exhibition on public.contradictions (exhibition_id);

-- ----------------------------------------------------------------------------
-- 11. timeline_events (Fragmented Timeline foundation)
-- ----------------------------------------------------------------------------
create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  event_time_label text not null,
  sort_order integer not null default 0,
  title text not null,
  description text,
  status claim_status not null default 'unknown',
  branch_group text,
  source_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_timeline_events_exhibition on public.timeline_events (exhibition_id, sort_order);

drop trigger if exists trg_timeline_events_updated_at on public.timeline_events;
create trigger trg_timeline_events_updated_at
  before update on public.timeline_events
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. visitor_interpretations (Visitor Verdict — never declares truth)
-- ----------------------------------------------------------------------------
create table if not exists public.visitor_interpretations (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  visitor_id uuid references public.profiles(id) on delete set null,
  session_fingerprint text,
  interpretation_label text not null check (char_length(trim(interpretation_label)) >= 2),
  rationale text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_visitor_interpretations_exhibition on public.visitor_interpretations (exhibition_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 13. activity_logs
-- ----------------------------------------------------------------------------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_logs_exhibition on public.activity_logs (exhibition_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Phase 3 pgvector IVFFlat / HNSW index preparation (uncomment once populated)
-- ----------------------------------------------------------------------------
-- create index if not exists idx_testimonies_embedding on public.testimonies using hnsw (embedding vector_cosine_ops);
-- create index if not exists idx_evidence_embedding on public.evidence using hnsw (embedding vector_cosine_ops);
-- create index if not exists idx_claims_embedding on public.claims using hnsw (embedding vector_cosine_ops);
