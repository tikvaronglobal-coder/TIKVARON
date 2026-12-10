alter table public.clinics force row level security;
alter table public.clinic_memberships force row level security;
alter table public.appointments force row level security;
alter table public.appointment_events force row level security;

drop policy appointments_insert_for_clinic_members on public.appointments;
create policy appointments_insert_as_request_only_for_clinic_members
  on public.appointments for insert to authenticated
  with check (
    status = 'requested'
    and scheduled_start_at is null
    and scheduled_end_at is null
    and confirmed_at is null
    and cancelled_at is null
    and (created_by is null or created_by = (select auth.uid()))
    and (updated_by is null or updated_by = (select auth.uid()))
    and exists (
      select 1 from public.clinic_memberships m
      where m.clinic_id = appointments.clinic_id
        and m.user_id = (select auth.uid())
        and m.is_active = true
    )
  );

revoke update on public.appointments from authenticated;
grant update (
  patient_name,
  patient_phone,
  patient_email,
  service_requested,
  preferred_start_at,
  preferred_end_at
) on public.appointments to authenticated;
