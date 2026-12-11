# TIKVARON Dental AI Receptionist — staging build

A Next.js prototype and isolated Supabase staging foundation for a multi-clinic dental receptionist and appointment-management platform.

## Verified staging foundation

- Dedicated Supabase project: `TIKVARON-Dental-Staging` (Free organisation, Mumbai `ap-south-1`, PostgreSQL 17).
- Current quoted project cost: **$0/month** under the existing Free organisation. No paid plan was activated.
- Applied database migrations:
  - `20261210170220_dental_clinic_appointments_tenant_security`
  - `20261210170528_dental_appointment_role_and_insert_hardening`
  - `20261210170642_dental_appointment_audit_fk_indexes`
- Tables: `clinics`, `clinic_memberships`, `appointments`, `appointment_events`.
- Row Level Security is enabled and forced on all four tables.
- Anonymous role has no table privileges.
- Authenticated staff can see only their own clinic membership and rows belonging to their clinic.
- Authenticated clients can create appointment requests and edit a limited set of patient/request fields. They cannot directly change appointment status, set scheduled times, write audit events, or mark a request confirmed.
- Appointment lifecycle and audit writes must be performed by a trusted server workflow after authentication, clinic-role verification and authoritative calendar checks.
- Database regression test: `supabase/tests/dental_tenant_rls.test.sql`. It creates two synthetic clinics/users inside a transaction, checks tenant isolation and write restrictions, tests anonymous denial, then rolls back all fixtures.
- Last staging regression run passed; the four tables contain zero rows after test rollback.

## Current application capabilities

- Conversational text receptionist using the server-side OpenAI Responses API when configured.
- Appointment request form with name, contact phone, requested service and preferred date/time.
- Client-side validation for required fields, phone format and past dates.
- Responsive reception and appointment request views.
- API key is read only on the server from `OPENAI_API_KEY`; model selected through `OPENAI_MODEL`.
- OpenAI request uses `store: false`.
- With `OPENAI_API_KEY` or `OPENAI_MODEL` absent, the chat endpoint returns a deterministic English/Kiswahili simulation and makes no OpenAI API request.
- When both AI environment values are configured, the UI labels the experience as AI Preview and warns that API usage may be billed.
- English is the default; the AI Preview is instructed to respond in Kiswahili when the caller uses or requests it.
- No real clinic facts are configured. The assistant must not invent hours, fees, availability or bookings.

## Critical limitations — not a live clinic system

- The browser interface still uses local storage for its demo request queue. The new database schema is staged but **not yet connected to the Next.js application**.
- The demo request form is for fictional test values only; it does not deliver data to a clinic.
- No clinic account login, staff invitation, trusted server appointment API, live calendar, WhatsApp, phone line, voice, SMS, reminders, staff handover or complete audit-writing workflow is connected.
- No clinic has been onboarded and no real patient data has been entered.
- A request is not a confirmed booking. Only the clinic's authoritative booking system can confirm availability and reservation.
- Do not enter real patient details, symptoms, diagnoses, medical records or payment information.
- The Free staging project can pause after inactivity and does not include automatic database backups. It is for synthetic-data development and security testing only, not production or live patient records.

## Local setup

1. Install Node.js 20.9 or later.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env.local` and add approved staging values.
4. Run `npm test` for appointment validation tests and TypeScript checks.
5. Run `npm run dev` and open http://localhost:3000.
6. Run database regression SQL only against the isolated staging project with a privileged SQL connection. It rolls back synthetic fixtures.

## Vercel

Keep the project rooted at `apps/dental-receptionist`. Add credentials only after the corresponding server integration exists and only to the Preview environment:

- `OPENAI_API_KEY`: project-scoped staging key.
- `OPENAI_MODEL`: verified supported model name.
- `TIKVARON_PREVIEW_PASSWORD`: a long, unique password stored in a password manager.
- `SUPABASE_URL`: the staging project API URL.
- `SUPABASE_PUBLISHABLE_KEY`: publishable key; never treat it as an authorization boundary.
- `SUPABASE_SERVICE_ROLE_KEY`: sensitive server-only key, never use a `NEXT_PUBLIC_` prefix and never expose it to the browser.

Keep Vercel Deployment Protection enabled. Never add production data or enable a billable key until access protection, usage limits and the end-to-end workflow have been tested.

## Next engineering milestones

1. Connect the Next.js server to Supabase using verified Auth sessions and server-only service credentials; remove browser-local appointment persistence.
2. Build appointment request, clinic inbox, staff ownership, review, confirmation, rescheduling, cancellation and immutable audit-event APIs.
3. Add clinic configuration, staff invitation and role-specific permissions; server-side code must verify clinic membership and role on every action.
4. Integrate clinic-approved calendar availability and conflict checks. Never label a request booked until the clinic calendar confirms it.
5. Add patient notifications and WhatsApp/telephony only after provider coverage, consent, cost and human-transfer behavior are validated.
6. Complete privacy, retention, deletion, backup/recovery, security, emergency escalation and human-oversight review before a live clinic pilot.
