import { NextResponse } from "next/server";
import { getPaypalConfig, isPaypalConfigAllowed, PAYPAL_AUDIT_AMOUNT, PAYPAL_AUDIT_CURRENCY } from "../../../../lib/paypal.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = getPaypalConfig();
  const ready = isPaypalConfigAllowed(config);
  return NextResponse.json(
    {
      ready,
      clientId: ready ? config.clientId : null,
      environment: config.environment,
      amount: PAYPAL_AUDIT_AMOUNT,
      currency: PAYPAL_AUDIT_CURRENCY,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
