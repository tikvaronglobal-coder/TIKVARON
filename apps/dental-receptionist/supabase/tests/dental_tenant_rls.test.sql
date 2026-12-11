-- Tenant-isolation regression test for TIKVARON Dental AI.
-- Run against an isolated Supabase staging project with a privileged SQL connection.
-- Creates two synthetic auth users and clinics inside a transaction, then rolls everything back.
-- Never use real patient or staff data in this test.

begin;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
('11111111-1111-4111-8111-111111111111','authenticated','authenticated','tenant-a-test@example.invalid','',now(),now(),now()),
('22222222-2222-4222-8222-222222222222','authenticated','authenticated','tenant-b-test@example.invalid','',now(),now(),now());

insert into public.clinics (id,name,slug,timezone)
values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Synthetic Clinic A','synthetic-clinic-a','Africa/Nairobi'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Synthetic Clinic B','synthetic-clinic-b','Asia/Kolkata');

insert into public.clinic_memberships (clinic_id,user_id,role,is_active)
values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','owner',true),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','owner',true);

insert into public.appointments
(id,clinic_id,patient_name,patient_phone,service_requested,preferred_start_at,status,source_channel)
values
('aaaaaaaa-0001-4001-8001-aaaaaaaaaaaa','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Synthetic Patient A','+254700000001','Cleaning',now() + interval '3 day','requested','website'),
('bbbbbbbb-0002-4002-8002-bbbbbbbbbbbb','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Synthetic Patient B','+919000000002','Check-up',now() + interval '4 day','requested','website');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

do $$
declare
  v_count integer;
  v_rows integer;
  v_blocked boolean := false;
begin
  select count(*) into v_count from public.clinics;
  if v_count <> 1 then raise exception 'Tenant A clinic visibility failed: %', v_count; end if;
  select count(*) into v_count from public.clinic_memberships;
  if v_count <> 1 then raise exception 'Tenant A membership visibility failed: %', v_count; end if;
  select count(*) into v_count from public.appointments;
  if v_count <> 1 then raise exception 'Tenant A appointment visibility failed: %', v_count; end if;

  insert into public.appointments
  (id,clinic_id,patient_name,patient_phone,service_requested,preferred_start_at,status,source_channel)
  values
  ('aaaaaaaa-0003-4003-8003-aaaaaaaaaaaa','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Synthetic Patient A2','+254700000003','Consultation',now() + interval '5 day','requested','staff');

  begin
    insert into public.appointments
    (clinic_id,patient_name,patient_phone,service_requested,preferred_start_at,status,source_channel)
    values
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Cross Tenant Should Fail','+919000000009','Consultation',now() + interval '6 day','requested','staff');
    raise exception 'Cross-tenant INSERT unexpectedly succeeded';
  exception
    when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'Cross-tenant INSERT was not blocked'; end if;

  update public.appointments
    set patient_name='Synthetic Patient A Updated'
    where id='aaaaaaaa-0003-4003-8003-aaaaaaaaaaaa';
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception 'Own-clinic patient update failed: % rows', v_rows; end if;

  update public.appointments
    set patient_name='Cross Tenant Update Should Fail'
    where id='bbbbbbbb-0002-4002-8002-bbbbbbbbbbbb';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'Cross-tenant UPDATE affected % rows', v_rows; end if;

  v_blocked := false;
  begin
    update public.appointments
      set status='confirmed', scheduled_start_at=now() + interval '8 day',
          scheduled_end_at=now() + interval '8 day 30 minutes'
      where id='aaaaaaaa-0003-4003-8003-aaaaaaaaaaaa';
    raise exception 'Direct authenticated status update unexpectedly succeeded';
  exception
    when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'Direct status update was not blocked'; end if;

  v_blocked := false;
  begin
    insert into public.appointments
    (clinic_id,patient_name,patient_phone,service_requested,preferred_start_at,
     scheduled_start_at,scheduled_end_at,status,source_channel)
    values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Invalid Confirmed','+254700000004','Cleaning',
     now() + interval '7 day',now() + interval '8 day',now() + interval '8 day 30 minutes',
     'confirmed','staff');
    raise exception 'Direct confirmed appointment INSERT unexpectedly succeeded';
  exception
    when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'Direct confirmed appointment INSERT was not blocked'; end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

do $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.clinics;
  if v_count <> 1 then raise exception 'Tenant B clinic visibility failed: %', v_count; end if;
  select count(*) into v_count from public.clinic_memberships;
  if v_count <> 1 then raise exception 'Tenant B membership visibility failed: %', v_count; end if;
  select count(*) into v_count from public.appointments;
  if v_count <> 1 then raise exception 'Tenant B appointment visibility failed: %', v_count; end if;
  if exists (select 1 from public.appointments where clinic_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then
    raise exception 'Tenant B can see Tenant A appointments';
  end if;
end;
$$;

reset role;
set local role anon;

do $$
begin
  begin
    perform count(*) from public.appointments;
    raise exception 'Anonymous role unexpectedly read appointments';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

rollback;
select 'PASS: two-tenant isolation, bounded client writes, server-only lifecycle updates and anonymous denial' as result;
