# TIKVARON Dental AI Receptionist — Revival Plan

Status: ACTIVE DEVELOPMENT PLAN (2026-12-09)
Product owner: TIKVARON
Initial launch market: Kenya
Expansion: international, subject to local validation and compliance

## Commercial objective

Build a reliable, clinic-configurable AI front desk that converts inbound enquiries into correctly routed appointment requests and measurable clinic outcomes. Prove willingness to pay and retention with a small paid pilot before scaling acquisition or infrastructure. Revenue ambition is not a forecast or guarantee.

## Evidence-based current baseline

- Existing Next.js 15 / React 19 application: apps/dental-receptionist/.
- Existing merged foundation: responsive text chat and server-side OpenAI Responses API route.
- Existing Vercel project: tikvaron-dental-receptionist, linked to this repository.
- Current Preview OPENAI_API_KEY and TIKVARON_PREVIEW_PASSWORD entries were found empty during the 2026-12-09 configuration audit; OPENAI_MODEL is set to gpt-6-luna. Do not infer that the AI service is live.
- Latest observed production deployment was READY, but project SSO protection is enabled and project live status is false. READY means build/deployment completed, not that the customer-facing product is operational.
- No booking form, database, clinic knowledge base, live voice/telephone, staff handover, consent capture, or production audit trail is implemented in the current app.
- The current CI test command is TypeScript typechecking; build command is next build.

## Product principles

1. Never invent clinic identity, services, fees, opening hours, availability, insurance coverage, or appointment confirmations.
2. Distinguish an appointment enquiry/request from a confirmed booking.
3. Do not diagnose, prescribe, interpret symptoms, or delay urgent in-person care.
4. Route clinical uncertainty, emergencies, complaints, safeguarding, privacy requests, and other sensitive matters to a human.
5. Collect the minimum personal information necessary and only after the clinic's privacy notice and lawful processing basis are configured.
6. Do not enter real patient information into the staging demo.
7. Keep secrets server-side, use least privilege, protect preview access, configure spend limits, and keep production disabled until explicit readiness approval.
8. Build test-first. Every new behavior must have automated tests and documented manual acceptance checks.

## Release sequence

### R0 — Restore and harden the staging foundation
- Verify project root, current deployment source, aliases, protection, and build settings.
- Implemented on the draft revival branch: clearly labeled no-key simulation with no upstream OpenAI request; English default with Kiswahili response on request/use; fictional-data-only demo wording; automated tests for clinic-fact abstention, booking truthfulness, clinical handoff, urgent escalation and Kiswahili responses.
- Repair preview configuration without exposing credentials.
- Keep a no-key demo mode clearly labelled as a simulation; do not silently pretend a simulated answer is a live AI answer.
- Add rate limiting and strict request validation before enabling billable AI traffic.
- Keep the Preview API key empty until rate limiting, access control and spending limits are configured and reviewed.
- Add tests for API validation, safety routing, and error states.

### R1 — Clinic configuration and knowledge
- Tenant-scoped clinic profile: name, branches, contacts, location, hours, services, fees, policies, languages, escalation contacts.
- Admin-only editing with validation and audit events.
- Retrieval must be grounded only in clinic-approved information; unknown answers must abstain and offer staff follow-up.
- No cross-clinic data access.

### R2 — Appointment request workflow
- Patient-facing request form with minimum fields, privacy notice, and explicit consent where required.
- Request states: received, needs staff review, approved, declined, reschedule requested, cancelled.
- Staff review queue and explicit confirmation workflow.
- Calendar integration only after clinic authorizes its account and operational rules.
- Never show “booked” until the clinic's source of truth confirms it.

### R3 — Voice and telephony
- Natural real-time voice; interruption/barge-in; conversation memory scoped to the current session.
- Telephony provider selection based on Kenya number availability, local call quality, pricing, and compliance.
- Human transfer/overflow, voicemail fallback, and outage handling.
- Call recording disabled by default until consent, retention, access and legal requirements are reviewed.

### R4 — Multi-tenant clinic operations
- Secure clinic accounts, role-based access, branch isolation, staff dashboard, audit trail, data export/deletion, monitoring and backups.
- Per-clinic quotas and usage metering.
- Operational analytics: call answer rate, enquiry-to-request conversion, staff response time, appointment outcomes, missed-call recovery and cost per completed workflow.

### R5 — Paid pilot and scale
- Start with one clinic and a limited paid pilot.
- Agree scope, service hours, escalation contacts, success metrics, data terms and support expectations in writing.
- Advertising spend remains KES 0 until first paying customer.
- Price from measured value, actual infrastructure costs and clinic willingness to pay; do not publish unsupported ROI claims.
- Expand to more Kenyan clinics only after reliability and retention are demonstrated; then validate additional markets individually.

## Initial acceptance criteria

- No fabricated clinic facts or appointment confirmations in any test scenario.
- Emergency and high-risk messages trigger clear urgent-care or human-escalation guidance.
- Unknown questions abstain safely.
- Booking requests are not represented as confirmed appointments.
- No sensitive patient information is stored in staging.
- Clinic A cannot read or modify Clinic B data.
- Secrets are never exposed to the browser or committed to Git.
- Staging is access-protected and billable usage is disabled until approved.
- Full typecheck, unit/integration tests and production build pass before merge.

## First pilot KPIs

- Successful inbound conversation rate.
- Enquiry-to-appointment-request conversion.
- Staff review/response time.
- Confirmed appointment rate (from clinic source of truth).
- Human escalation correctness.
- AI factuality and safe-abstention rate.
- Cost per handled conversation and per confirmed appointment.
- Clinic weekly active usage, renewal intent and paid retention.

## Explicit non-goals for the first release

- Autonomous diagnosis or treatment advice.
- Autonomous confirmation/cancellation without clinic system authority.
- Processing real patient data in the public demo.
- Broad multi-country launch before local language, telephony, privacy and regulatory validation.
- Large infrastructure spend before a paying customer.
