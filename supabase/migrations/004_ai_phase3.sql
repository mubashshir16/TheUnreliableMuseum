-- ============================================================================
-- The Unreliable Museum — Phase 3 Generative AI & Vector Retrieval Schema
-- Preserves all Phase 1/2 tables, records, and RLS policies.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend existing tables for analysis versioning, approval, & metadata
-- ----------------------------------------------------------------------------
alter table public.exhibitions
  add column if not exists latest_analysis_version integer not null default 0,
  add column if not exists source_fingerprint text,
  add column if not exists analysis_invalidated boolean not null default false;

alter table public.claims
  add column if not exists analysis_job_id uuid,
  add column if not exists analysis_version integer not null default 1,
  add column if not exists review_status submission_status not null default 'pending',
  add column if not exists entities jsonb not null default '{}'::jsonb,
  add column if not exists missing_info text;

alter table public.contradictions
  add column if not exists analysis_job_id uuid,
  add column if not exists analysis_version integer not null default 1,
  add column if not exists relationship_class text not null default 'contradiction'
    check (relationship_class in ('agreement', 'contradiction', 'partial_agreement', 'unrelated', 'insufficient_evidence')),
  add column if not exists review_status submission_status not null default 'pending';

alter table public.timeline_events
  add column if not exists analysis_job_id uuid,
  add column if not exists analysis_version integer not null default 1,
  add column if not exists review_status submission_status not null default 'pending',
  add column if not exists witness_perspective text,
  add column if not exists is_missing_period boolean not null default false;

alter table public.evidence
  add column if not exists ai_processed_at timestamptz,
  add column if not exists ai_review_status submission_status not null default 'pending';

-- ----------------------------------------------------------------------------
-- 2. ai_analysis_jobs
-- ----------------------------------------------------------------------------
create table if not exists public.ai_analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  requested_by uuid references public.profiles(id) on delete set null,
  analysis_version integer not null default 1,
  source_fingerprint text not null,
  provider text not null,
  model_name text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed', 'invalidated')),
  progress_percent integer not null default 0 check (progress_percent >= 0 and progress_percent <= 100),
  current_stage text not null default 'queued',
  stages_completed jsonb not null default '[]'::jsonb,
  error_message text,
  token_usage jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ai_jobs_exhibition on public.ai_analysis_jobs (exhibition_id, created_at desc);
create index if not exists idx_ai_jobs_fingerprint on public.ai_analysis_jobs (exhibition_id, source_fingerprint, status);

drop trigger if exists trg_ai_jobs_updated_at on public.ai_analysis_jobs;
create trigger trg_ai_jobs_updated_at
  before update on public.ai_analysis_jobs
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. audio_transcripts (Memory Echoes)
-- ----------------------------------------------------------------------------
create table if not exists public.audio_transcripts (
  id uuid primary key default gen_random_uuid(),
  evidence_id uuid not null unique references public.evidence(id) on delete cascade,
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  provider text not null,
  model_name text not null,
  full_text text not null,
  language text,
  segments jsonb not null default '[]'::jsonb,
  key_details jsonb not null default '[]'::jsonb,
  review_status submission_status not null default 'pending',
  embedding vector(1536),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audio_transcripts_exhibition on public.audio_transcripts (exhibition_id);

drop trigger if exists trg_audio_transcripts_updated_at on public.audio_transcripts;
create trigger trg_audio_transcripts_updated_at
  before update on public.audio_transcripts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. evidence_observations (Multimodal Evidence Inspector)
-- ----------------------------------------------------------------------------
create table if not exists public.evidence_observations (
  id uuid primary key default gen_random_uuid(),
  evidence_id uuid not null unique references public.evidence(id) on delete cascade,
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  provider text not null,
  model_name text not null,
  visible_observations jsonb not null default '[]'::jsonb,
  extracted_text text,
  detected_dates jsonb not null default '[]'::jsonb,
  detected_locations jsonb not null default '[]'::jsonb,
  ai_interpretations jsonb not null default '[]'::jsonb,
  linked_claim_ids jsonb not null default '[]'::jsonb,
  review_status submission_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_evidence_observations_exhibition on public.evidence_observations (exhibition_id);

drop trigger if exists trg_evidence_observations_updated_at on public.evidence_observations;
create trigger trg_evidence_observations_updated_at
  before update on public.evidence_observations
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. generated_narratives (Parallel Realities, AI Curator Pack, 3D Manifest)
-- ----------------------------------------------------------------------------
create table if not exists public.generated_narratives (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  analysis_job_id uuid references public.ai_analysis_jobs(id) on delete set null,
  analysis_version integer not null default 1,
  narrative_type text not null
    check (narrative_type in ('parallel_reality', 'ai_curator_pack', 'gallery_3d_manifest')),
  testimony_id uuid references public.testimonies(id) on delete cascade,
  perspective_label text,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  image_storage_path text,
  image_url text,
  is_ai_reconstruction boolean not null default true,
  review_status submission_status not null default 'pending',
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_generated_narratives_exhibition
  on public.generated_narratives (exhibition_id, narrative_type, review_status);

drop trigger if exists trg_generated_narratives_updated_at on public.generated_narratives;
create trigger trg_generated_narratives_updated_at
  before update on public.generated_narratives
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. memory_evolution_reports (Testimony Version Comparison)
-- ----------------------------------------------------------------------------
create table if not exists public.memory_evolution_reports (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions(id) on delete cascade,
  testimony_id uuid not null references public.testimonies(id) on delete cascade,
  analysis_job_id uuid references public.ai_analysis_jobs(id) on delete set null,
  from_version integer not null,
  to_version integer not null,
  added_details jsonb not null default '[]'::jsonb,
  removed_details jsonb not null default '[]'::jsonb,
  modified_statements jsonb not null default '[]'::jsonb,
  changed_timestamps jsonb not null default '[]'::jsonb,
  emerging_contradictions jsonb not null default '[]'::jsonb,
  consistent_recollections jsonb not null default '[]'::jsonb,
  summary text,
  review_status submission_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_memory_evolution_exhibition
  on public.memory_evolution_reports (exhibition_id, testimony_id);

-- ----------------------------------------------------------------------------
-- 7. ai_usage_records (Token tracking & audit)
-- ----------------------------------------------------------------------------
create table if not exists public.ai_usage_records (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid references public.exhibitions(id) on delete cascade,
  job_id uuid references public.ai_analysis_jobs(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  provider text not null,
  model_name text not null,
  operation text not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  latency_ms integer not null default 0,
  success boolean not null default true,
  error_code text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ai_usage_exhibition on public.ai_usage_records (exhibition_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. pgvector HNSW Indexes & Exhibition-Scoped Semantic Search RPC
-- ----------------------------------------------------------------------------
create index if not exists idx_testimonies_embedding_hnsw
  on public.testimonies using hnsw (embedding vector_cosine_ops);
create index if not exists idx_evidence_embedding_hnsw
  on public.evidence using hnsw (embedding vector_cosine_ops);
create index if not exists idx_claims_embedding_hnsw
  on public.claims using hnsw (embedding vector_cosine_ops);
create index if not exists idx_audio_transcripts_embedding_hnsw
  on public.audio_transcripts using hnsw (embedding vector_cosine_ops);

create or replace function public.match_exhibition_sources(
  target_exhibition_id uuid,
  query_embedding vector(1536),
  match_count integer default 8,
  include_unapproved boolean default false
)
returns table (
  source_kind text,
  source_id uuid,
  title text,
  snippet text,
  similarity float
)
language sql
stable
security definer
set search_path = public
as $$
  with candidates as (
    select
      'testimony'::text as source_kind,
      t.id as source_id,
      t.witness_name as title,
      left(t.content, 600) as snippet,
      1 - (t.embedding <=> query_embedding) as similarity
    from public.testimonies t
    where t.exhibition_id = target_exhibition_id
      and t.embedding is not null
      and (include_unapproved or t.status = 'approved')

    union all

    select
      'audio_transcript'::text as source_kind,
      a.evidence_id as source_id,
      coalesce(e.title, 'Audio Testimony') as title,
      left(a.full_text, 600) as snippet,
      1 - (a.embedding <=> query_embedding) as similarity
    from public.audio_transcripts a
    join public.evidence e on e.id = a.evidence_id
    where a.exhibition_id = target_exhibition_id
      and a.embedding is not null
      and (include_unapproved or (e.status = 'approved' and a.review_status = 'approved'))

    union all

    select
      'evidence'::text as source_kind,
      e.id as source_id,
      e.title as title,
      left(coalesce(e.description, e.original_filename), 600) as snippet,
      1 - (e.embedding <=> query_embedding) as similarity
    from public.evidence e
    where e.exhibition_id = target_exhibition_id
      and e.embedding is not null
      and (include_unapproved or e.status = 'approved')

    union all

    select
      'claim'::text as source_kind,
      c.id as source_id,
      coalesce(c.topic, 'Claim') as title,
      left(c.claim_text, 600) as snippet,
      1 - (c.embedding <=> query_embedding) as similarity
    from public.claims c
    where c.exhibition_id = target_exhibition_id
      and c.embedding is not null
      and (include_unapproved or c.review_status = 'approved')
  )
  select * from candidates
  order by similarity desc
  limit greatest(match_count, 1);
$$;

-- ----------------------------------------------------------------------------
-- 9. Source Invalidation Trigger (marks prior AI analysis outdated on edits)
-- ----------------------------------------------------------------------------
create or replace function public.mark_exhibition_analysis_invalidated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and tg_table_name = 'testimonies' then
    if new.content is not distinct from old.content
       and new.status is not distinct from old.status
       and new.current_version is not distinct from old.current_version then
      return new;
    end if;
  elsif tg_op = 'UPDATE' and tg_table_name = 'evidence' then
    if new.checksum_sha256 is not distinct from old.checksum_sha256
       and new.status is not distinct from old.status
       and new.title is not distinct from old.title then
      return new;
    end if;
  end if;

  update public.exhibitions
  set analysis_invalidated = true
  where id = coalesce(new.exhibition_id, old.exhibition_id)
    and latest_analysis_version > 0;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_invalidate_on_testimony_change on public.testimonies;
create trigger trg_invalidate_on_testimony_change
  after insert or update or delete on public.testimonies
  for each row execute function public.mark_exhibition_analysis_invalidated();

drop trigger if exists trg_invalidate_on_evidence_change on public.evidence;
create trigger trg_invalidate_on_evidence_change
  after insert or update or delete on public.evidence
  for each row execute function public.mark_exhibition_analysis_invalidated();

-- ----------------------------------------------------------------------------
-- 10. Row-Level Security & Grants for Phase 3 AI Tables
-- ----------------------------------------------------------------------------
alter table public.ai_analysis_jobs enable row level security;
alter table public.audio_transcripts enable row level security;
alter table public.evidence_observations enable row level security;
alter table public.generated_narratives enable row level security;
alter table public.memory_evolution_reports enable row level security;
alter table public.ai_usage_records enable row level security;

create policy "Curators view AI analysis jobs"
  on public.ai_analysis_jobs for select
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()));

create policy "Approved transcripts visible on published exhibits; all to curator"
  on public.audio_transcripts for select
  using (
    (review_status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (auth.uid() is not null and public.is_exhibition_curator(exhibition_id, auth.uid()))
  );

create policy "Approved observations visible on published exhibits; all to curator"
  on public.evidence_observations for select
  using (
    (review_status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (auth.uid() is not null and public.is_exhibition_curator(exhibition_id, auth.uid()))
  );

create policy "Approved narratives visible on published exhibits; all to curator"
  on public.generated_narratives for select
  using (
    (review_status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (auth.uid() is not null and public.is_exhibition_curator(exhibition_id, auth.uid()))
  );

create policy "Approved evolution reports visible on published exhibits; all to curator"
  on public.memory_evolution_reports for select
  using (
    (review_status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (auth.uid() is not null and public.is_exhibition_curator(exhibition_id, auth.uid()))
  );

create policy "Curators view AI usage records"
  on public.ai_usage_records for select
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()));

-- Grants
grant all privileges on
  public.ai_analysis_jobs,
  public.audio_transcripts,
  public.evidence_observations,
  public.generated_narratives,
  public.memory_evolution_reports,
  public.ai_usage_records
to service_role;

grant select on
  public.audio_transcripts,
  public.evidence_observations,
  public.generated_narratives,
  public.memory_evolution_reports
to anon, authenticated;

grant select on
  public.ai_analysis_jobs,
  public.ai_usage_records
to authenticated;

grant execute on function
  public.match_exhibition_sources(uuid, vector, integer, boolean)
to anon, authenticated, service_role;

-- Storage bucket for AI-generated reconstruction imagery (clearly labeled)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ai-reconstructions',
  'ai-reconstructions',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Public read access for AI reconstructions"
  on storage.objects for select
  using (bucket_id = 'ai-reconstructions');
