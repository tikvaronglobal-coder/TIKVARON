import { NextRequest, NextResponse } from "next/server";
import { capturePaypalOrder, getPaypalConfig, isSameOriginRequest } from "../../../../lib/paypal.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request.url, request.headers.get("origin"))) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payment confirmation request." }, { status: 400 });
  }

  const orderId = typeof body === "object" && body !== null && "orderId" in body
    ? (body as { orderId?: unknown }).orderId
    : undefined;
  if (typeof orderId !== "string") {
    return NextResponse.json({ error: "Invalid PayPal order reference." }, { status: 400 });
  }

  try {
    const capture = await capturePaypalOrder(getPaypalConfig(), orderId);
    return NextResponse.json(capture, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "PayPal has not confirmed this payment. Contact TIKVARON before retrying." }, { status: 409 });
  }
}
