# TIKVARON Dental AI Receptionist — staging prototype

A Next.js staging prototype combining a conversational dental front desk with an appointment-request intake and review workspace.

## Current prototype capabilities

- Conversational text receptionist using the server-side OpenAI Responses API when configured.
- Appointment request form: patient name, contact phone, requested service, preferred date/time and a short non-clinical note.
- Client-side validation for required fields, phone format, past dates and note length.
- Appointment request queue with demo statuses: new, contacted, confirmed (demo), declined.
- Demo request data persists in the current browser's local storage only.
- Responsive reception and appointment-management views.
- API key is read only on the server from `OPENAI_API_KEY`; model selected through `OPENAI_MODEL`.
- OpenAI request uses `store: false`.
- When a billable API key is configured, HTTP Basic Auth protects the app and API through Next.js middleware.
- No real clinic facts are configured. The assistant must not invent hours, fees, availability or bookings.

## Important limitations — not a live clinic system

- Appointment requests are not transmitted to a clinic or staff member.
- Browser-local demo records are not a secure database, are not shared between devices and can be cleared by the browser.
- A status marked "confirmed" is only a local demonstration label, not an actual appointment confirmation.
- No clinic account authentication, multi-tenant database, calendar integration, phone line, live voice, WhatsApp, staff handover, audit trail or production monitoring is connected.
- Do not enter real patient details, symptoms, medical records or payment information.

## Local setup

1. Install Node.js 20.9 or later.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env.local` and add approved staging values.
4. Run `npm test` for appointment validation tests and TypeScript checks.
5. Run `npm run dev` and open http://localhost:3000.

## Vercel

Set the project root directory to `apps/dental-receptionist`. Add these as sensitive/server-side Preview environment variables only after approval:

- `OPENAI_API_KEY`: project-scoped staging key.
- `OPENAI_MODEL`: approved model name.
- `TIKVARON_PREVIEW_PASSWORD`: a long, unique password stored in a password manager.

Keep Vercel Deployment Protection enabled as an additional layer. Never expose these variables with a `NEXT_PUBLIC_` prefix. Do not add production patient data or enable a billable key until access protection and a spending limit have been configured and tested.

## Next engineering milestones

1. Replace browser-only demo storage with an authenticated, tenant-isolated database and server-side request workflow.
2. Add clinic configuration, staff roles, audit history and clinic-approved knowledge.
3. Add explicit staff review and calendar integration; never label a request booked until the clinic calendar confirms it.
4. Add voice and telephony after validating local provider coverage, costs and human-transfer behavior.
5. Complete privacy, retention, deletion, security, emergency escalation and human-oversight review before a live clinic pilot.
