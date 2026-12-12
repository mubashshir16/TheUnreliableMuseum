-- ============================================================================
-- The Unreliable Museum — Phase 2 Row Level Security & Storage Policies
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Authorization Helper Functions
-- ----------------------------------------------------------------------------
create or replace function public.is_exhibition_curator(ex_id uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.exhibitions e
    where e.id = ex_id and e.created_by = uid
  )
  or exists (
    select 1 from public.exhibition_members m
    where m.exhibition_id = ex_id
      and m.user_id = uid
      and m.role = 'curator'
  );
$$;

create or replace function public.is_exhibition_member(ex_id uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_exhibition_curator(ex_id, uid)
  or exists (
    select 1 from public.exhibition_members m
    where m.exhibition_id = ex_id
      and m.user_id = uid
      and m.role in ('curator', 'contributor')
  );
$$;

create or replace function public.is_exhibition_published(ex_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.exhibitions e
    where e.id = ex_id and e.status = 'published'
  );
$$;

-- ----------------------------------------------------------------------------
-- Enable RLS Across All Tables
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.exhibitions enable row level security;
alter table public.exhibition_members enable row level security;
alter table public.invitations enable row level security;
alter table public.testimonies enable row level security;
alter table public.testimony_versions enable row level security;
alter table public.evidence enable row level security;
alter table public.claims enable row level security;
alter table public.claim_sources enable row level security;
alter table public.contradictions enable row level security;
alter table public.timeline_events enable row level security;
alter table public.visitor_interpretations enable row level security;
alter table public.activity_logs enable row level security;

-- ----------------------------------------------------------------------------
-- profiles policies
-- ----------------------------------------------------------------------------
create policy "Profiles readable by self or public display"
  on public.profiles for select
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- exhibitions policies
-- ----------------------------------------------------------------------------
create policy "Published exhibitions are public; drafts visible to members"
  on public.exhibitions for select
  using (
    status = 'published'
    or (auth.uid() is not null and public.is_exhibition_member(id, auth.uid()))
  );

create policy "Authenticated users can create exhibitions"
  on public.exhibitions for insert
  to authenticated
  with check (auth.uid() = created_by);

create policy "Curators can update their exhibitions"
  on public.exhibitions for update
  to authenticated
  using (public.is_exhibition_curator(id, auth.uid()))
  with check (public.is_exhibition_curator(id, auth.uid()));

create policy "Curators can delete their exhibitions"
  on public.exhibitions for delete
  to authenticated
  using (public.is_exhibition_curator(id, auth.uid()));

-- ----------------------------------------------------------------------------
-- exhibition_members policies
-- ----------------------------------------------------------------------------
create policy "Members can view exhibition roster"
  on public.exhibition_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_exhibition_curator(exhibition_id, auth.uid())
  );

create policy "Curators manage exhibition members"
  on public.exhibition_members for all
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()))
  with check (public.is_exhibition_curator(exhibition_id, auth.uid()));

-- ----------------------------------------------------------------------------
-- invitations policies
-- ----------------------------------------------------------------------------
create policy "Curators manage invitations"
  on public.invitations for all
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()))
  with check (public.is_exhibition_curator(exhibition_id, auth.uid()));

-- ----------------------------------------------------------------------------
-- testimonies policies
-- ----------------------------------------------------------------------------
create policy "Approved testimonies public on published exhibits; drafts to author/curator"
  on public.testimonies for select
  using (
    (status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (
      auth.uid() is not null
      and (
        author_id = auth.uid()
        or public.is_exhibition_curator(exhibition_id, auth.uid())
      )
    )
  );

create policy "Exhibition members can submit testimonies"
  on public.testimonies for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.is_exhibition_member(exhibition_id, auth.uid())
  );

create policy "Authors can edit own testimonies or curators can review"
  on public.testimonies for update
  to authenticated
  using (
    author_id = auth.uid()
    or public.is_exhibition_curator(exhibition_id, auth.uid())
  )
  with check (
    author_id = auth.uid()
    or public.is_exhibition_curator(exhibition_id, auth.uid())
  );

-- ----------------------------------------------------------------------------
-- testimony_versions policies
-- ----------------------------------------------------------------------------
create policy "Authors and curators can view testimony version history"
  on public.testimony_versions for select
  to authenticated
  using (
    exists (
      select 1 from public.testimonies t
      where t.id = testimony_id
        and (
          t.author_id = auth.uid()
          or public.is_exhibition_curator(t.exhibition_id, auth.uid())
        )
    )
  );

create policy "Authors and curators can insert testimony versions"
  on public.testimony_versions for insert
  to authenticated
  with check (
    exists (
      select 1 from public.testimonies t
      where t.id = testimony_id
        and (
          t.author_id = auth.uid()
          or public.is_exhibition_curator(t.exhibition_id, auth.uid())
        )
    )
  );

-- ----------------------------------------------------------------------------
-- evidence policies
-- ----------------------------------------------------------------------------
create policy "Approved evidence public on published exhibits; private to uploader/curator"
  on public.evidence for select
  using (
    (status = 'approved' and public.is_exhibition_published(exhibition_id))
    or (
      auth.uid() is not null
      and (
        uploaded_by = auth.uid()
        or public.is_exhibition_curator(exhibition_id, auth.uid())
      )
    )
  );

create policy "Members can upload evidence"
  on public.evidence for insert
  to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.is_exhibition_member(exhibition_id, auth.uid())
  );

create policy "Curators and uploaders can update evidence"
  on public.evidence for update
  to authenticated
  using (
    uploaded_by = auth.uid()
    or public.is_exhibition_curator(exhibition_id, auth.uid())
  )
  with check (
    uploaded_by = auth.uid()
    or public.is_exhibition_curator(exhibition_id, auth.uid())
  );

-- ----------------------------------------------------------------------------
-- claims, claim_sources, contradictions, timeline_events policies
-- ----------------------------------------------------------------------------
create policy "AI claims readable when exhibition is published or user is member"
  on public.claims for select
  using (
    public.is_exhibition_published(exhibition_id)
    or (auth.uid() is not null and public.is_exhibition_member(exhibition_id, auth.uid()))
  );

create policy "Curators manage claims"
  on public.claims for all
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()))
  with check (public.is_exhibition_curator(exhibition_id, auth.uid()));

create policy "Claim sources readable with claim visibility"
  on public.claim_sources for select
  using (
    exists (
      select 1 from public.claims c
      where c.id = claim_id
        and (
          public.is_exhibition_published(c.exhibition_id)
          or (auth.uid() is not null and public.is_exhibition_member(c.exhibition_id, auth.uid()))
        )
    )
  );

create policy "Contradictions readable when exhibition is published or user is member"
  on public.contradictions for select
  using (
    public.is_exhibition_published(exhibition_id)
    or (auth.uid() is not null and public.is_exhibition_member(exhibition_id, auth.uid()))
  );

create policy "Timeline events readable when exhibition is published or user is member"
  on public.timeline_events for select
  using (
    public.is_exhibition_published(exhibition_id)
    or (auth.uid() is not null and public.is_exhibition_member(exhibition_id, auth.uid()))
  );

create policy "Curators manage timeline events"
  on public.timeline_events for all
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()))
  with check (public.is_exhibition_curator(exhibition_id, auth.uid()));

-- ----------------------------------------------------------------------------
-- visitor_interpretations policies
-- ----------------------------------------------------------------------------
create policy "Interpretations readable on published exhibitions"
  on public.visitor_interpretations for select
  using (
    public.is_exhibition_published(exhibition_id)
    or (auth.uid() is not null and public.is_exhibition_curator(exhibition_id, auth.uid()))
  );

create policy "Anyone can submit interpretation on published exhibition"
  on public.visitor_interpretations for insert
  with check (public.is_exhibition_published(exhibition_id));

-- ----------------------------------------------------------------------------
-- activity_logs policies
-- ----------------------------------------------------------------------------
create policy "Curators can read activity logs for their exhibitions"
  on public.activity_logs for select
  to authenticated
  using (public.is_exhibition_curator(exhibition_id, auth.uid()));

-- ----------------------------------------------------------------------------
-- Supabase Storage Buckets
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'exhibition-covers',
    'exhibition-covers',
    true,
    10485760, -- 10 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'exhibition-evidence',
    'exhibition-evidence',
    false, -- Private bucket; accessed via backend-verified signed URLs
    26214400, -- 25 MB
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'text/plain',
      'text/markdown',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mpeg',
      'audio/wav',
      'audio/mp4',
      'audio/ogg',
      'audio/webm'
    ]
  )
on conflict (id) do nothing;

-- Storage RLS for covers (public read, authenticated curator upload via backend/client)
create policy "Public read access for exhibition covers"
  on storage.objects for select
  using (bucket_id = 'exhibition-covers');

create policy "Authenticated users can upload exhibition covers"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'exhibition-covers');

-- Private evidence bucket: only service role / backend signed URLs or uploader folder access
create policy "Uploaders can access own staged evidence objects"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'exhibition-evidence'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
