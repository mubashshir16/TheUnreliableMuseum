-- ============================================================================
-- The Unreliable Museum — Migration 003: Explicit Role Privileges (GRANTs)
-- Required so PostgREST roles (service_role, authenticated, anon) can access
-- public schema tables while Row Level Security enforces per-row access.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Service role (FastAPI server-side admin client)
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;

-- Authenticated users (subject to RLS policies in 002_rls_and_storage.sql)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Anonymous visitors (subject to RLS policies — only published content & visitor interpretations)
grant select on
  public.profiles,
  public.exhibitions,
  public.testimonies,
  public.evidence,
  public.claims,
  public.claim_sources,
  public.contradictions,
  public.timeline_events,
  public.visitor_interpretations
to anon;

grant insert on public.visitor_interpretations to anon;

-- Authorization helper functions
grant execute on function
  public.is_exhibition_curator(uuid, uuid),
  public.is_exhibition_member(uuid, uuid),
  public.is_exhibition_published(uuid)
to anon, authenticated, service_role;

-- Default privileges for any future Phase 3 tables
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
