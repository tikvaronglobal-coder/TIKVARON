create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  timezone text not null default 'Africa/Nairobi',
  default_language text not null default 'en' check (default_language in ('en','sw')),
  status text not null default 'active' check (status in ('active','suspended','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clinic_memberships (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner','admin','receptionist','clinician')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clinic_id, user_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  patient_name text not null check (char_length(btrim(patient_name)) between 1 and 120),
  patient_phone text not null check (char_length(btrim(patient_phone)) between 7 and 32),
  patient_email text check (patient_email is null or char_length(patient_email) <= 254),
  service_requested text not null check (char_length(btrim(service_requested)) between 1 and 120),
  preferred_start_at timestamptz not null,
  preferred_end_at timestamptz,
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  status text not null default 'requested'
    check (status in ('requested','under_review','confirmed','declined','reschedule_requested','cancelled','completed','no_show')),
  source_channel text not null default 'website'
    check (source_channel in ('website','whatsapp','phone','staff','other')),
  consent_recorded_at timestamptz,
  consent_text_version text check (consent_text_version is null or char_length(consent_text_version) <= 40),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  check (preferred_end_at is null or preferred_end_at > preferred_start_at),
  check (scheduled_end_at is null or scheduled_start_at is not null and scheduled_end_at > scheduled_start_at),
  check (status <> 'confirmed' or scheduled_start_at is not null),
  unique (clinic_id, id)
);

create table public.appointment_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete restrict,
  appointment_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in (
    'requested','review_started','confirmed','declined','reschedule_requested',
    'rescheduled','cancelled','completed','no_show','note_added'
  )),
  previous_status text,
  new_status text,
  occurred_at timestamptz not null default now(),
  constraint appointment_events_appointment_tenant_fk
    foreign key (clinic_id, appointment_id)
    references public.appointments(clinic_id, id) on delete restrict
);

create index clinic_memberships_user_active_idx
  on public.clinic_memberships(user_id, clinic_id) where is_active;
create index appointments_clinic_status_preferred_idx
  on public.appointments(clinic_id, status, preferred_start_at);
create index appointments_clinic_scheduled_idx
  on public.appointments(clinic_id, scheduled_start_at)
  where scheduled_start_at is not null;
create index appointment_events_clinic_appointment_time_idx
  on public.appointment_events(clinic_id, appointment_id, occurred_at desc);

alter table public.clinics enable row level security;
alter table public.clinic_memberships enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_events enable row level security;

create policy clinics_select_for_active_members
  on public.clinics for select to authenticated
  using (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = clinics.id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

create policy memberships_select_own_active_rows
  on public.clinic_memberships for select to authenticated
  using (user_id = (select auth.uid()));

create policy appointments_select_for_clinic_members
  on public.appointments for select to authenticated
  using (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointments.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

create policy appointments_insert_for_clinic_members
  on public.appointments for insert to authenticated
  with check (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointments.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

create policy appointments_update_for_clinic_members
  on public.appointments for update to authenticated
  using (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointments.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointments.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

create policy appointment_events_select_for_clinic_members
  on public.appointment_events for select to authenticated
  using (
    exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointment_events.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

revoke all on table public.clinics, public.clinic_memberships,
  public.appointments, public.appointment_events from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.clinics, public.clinic_memberships to authenticated;
grant select, insert, update on public.appointments to authenticated;
grant select on public.appointment_events to authenticated;

comment on table public.clinics is
  'Dental clinic tenant registry. Access is restricted by clinic_memberships RLS.';
comment on table public.clinic_memberships is
  'Staff membership and clinic role mapping. Direct client reads are restricted to the current user row.';
comment on table public.appointments is
  'Appointment requests and confirmed schedule entries. Do not store diagnoses or clinical notes here.';
comment on table public.appointment_events is
  'Append-only application audit events. Clients can read only; trusted server workflow writes events.';
