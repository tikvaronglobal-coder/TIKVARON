import { NextRequest, NextResponse } from "next/server";
import { createPaypalOrder, getPaypalConfig, isSameOriginRequest } from "../../../../lib/paypal.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request.url, request.headers.get("origin"))) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }

  try {
    const order = await createPaypalOrder(getPaypalConfig());
    return NextResponse.json(order, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "PayPal checkout is unavailable." }, { status: 503 });
  }
}
