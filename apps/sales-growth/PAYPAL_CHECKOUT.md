# TIKVARON PayPal Checkout

## Purpose

This is a private, unlisted payment page for a prospect who has already completed discovery and accepted a written TIKVARON Global Revenue Workflow Audit proposal at exactly $397 USD. It is not a general buy-now route and is not linked from public navigation.

## Server configuration

Configure these environment variables in the Vercel `tikvaron-sales-growth` project:

- `PAYPAL_CLIENT_ID`: PayPal REST application client ID.
- `PAYPAL_CLIENT_SECRET`: PayPal REST application secret. Mark as Sensitive. This is server-only and must never be prefixed with `NEXT_PUBLIC_`.
- `PAYPAL_ENVIRONMENT`: `sandbox` for testing; only `live` when production credentials are configured and the merchant account is verified.

Use Sandbox credentials in Preview first. Do not add live credentials to Preview. The default environment is Sandbox. With no credentials set, the payment page remains unavailable and no PayPal order can be created.

## Controls

- The server determines the $397.00 USD amount; the browser cannot submit an amount or SKU.
- The capture endpoint verifies the PayPal order ID, purchase reference, currency, exact amount and payer approval before capturing.
- Success is displayed only after PayPal reports a completed $397.00 USD capture.
- Payment API POST routes reject requests without a matching same-origin `Origin` header.
- Only `/api/paypal/*` is exempted from the private operations middleware; all other `/api/*` and `/internal/*` paths remain protected.
- The payment page is `noindex` and is not linked in public site navigation. Send it only after written proposal acceptance.
- PayPal credentials never enter source control or browser JavaScript; only the public client ID is returned to the checkout client.

## Verification

From `apps/sales-growth` run:

- `npm test`
- `npm run typecheck`
- `npm run build`

Run checkout tests with PayPal Sandbox buyer and seller accounts. Do not execute a real-money test charge. Do not set Production to live mode until the merchant's own PayPal account and payout route are verified.
