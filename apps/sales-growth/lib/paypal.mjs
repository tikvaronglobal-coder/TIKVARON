import { randomUUID } from "node:crypto";

export const PAYPAL_AUDIT_AMOUNT = "397.00";
export const PAYPAL_AUDIT_CURRENCY = "USD";
export const PAYPAL_AUDIT_CUSTOM_ID = "TIKVARON-RWA-397";

export function getPaypalConfig(env = process.env) {
  return {
    clientId: env.PAYPAL_CLIENT_ID?.trim() ?? "",
    clientSecret: env.PAYPAL_CLIENT_SECRET?.trim() ?? "",
    environment: env.PAYPAL_ENVIRONMENT === "live" ? "live" : "sandbox",
    deploymentEnvironment: env.VERCEL_ENV ?? "",
  };
}

export function isPaypalConfigAllowed(config) {
  if (!config?.clientId || !config?.clientSecret) return false;
  if (config.deploymentEnvironment === "production") return config.environment === "live";
  if (config.deploymentEnvironment === "preview") return config.environment === "sandbox";
  return true;
}

export function isSameOriginRequest(requestUrl, origin) {
  if (!origin) return false;
  try {
    return new URL(requestUrl).origin === new URL(origin).origin;
  } catch {
    return false;
  }
}

function assertConfigured(config) {
  if (!config?.clientId || !config?.clientSecret) {
    throw new Error("PayPal is not configured");
  }
  if (!isPaypalConfigAllowed(config)) {
    throw new Error("PayPal credentials do not match this deployment environment");
  }
}

function apiBaseUrl(environment) {
  return environment === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

async function readJson(response, operation) {
  if (!response.ok) {
    throw new Error(`PayPal ${operation} failed with status ${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`PayPal ${operation} returned an invalid response`);
  }
}

async function getAccessToken(config, fetchImpl) {
  assertConfigured(config);
  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const response = await fetchImpl(`${apiBaseUrl(config.environment)}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const data = await readJson(response, "authentication");
  if (typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("PayPal authentication response did not contain an access token");
  }
  return data.access_token;
}

async function paypalRequest(config, accessToken, path, options, operation, fetchImpl) {
  const response = await fetchImpl(`${apiBaseUrl(config.environment)}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    cache: "no-store",
  });
  return readJson(response, operation);
}

export async function createPaypalOrder(config, fetchImpl = fetch) {
  const accessToken = await getAccessToken(config, fetchImpl);
  const order = await paypalRequest(
    config,
    accessToken,
    "/v2/checkout/orders",
    {
      method: "POST",
      headers: { "PayPal-Request-Id": randomUUID() },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: PAYPAL_AUDIT_CUSTOM_ID,
            custom_id: PAYPAL_AUDIT_CUSTOM_ID,
            description: "TIKVARON Global Revenue Workflow Audit",
            amount: {
              currency_code: PAYPAL_AUDIT_CURRENCY,
              value: PAYPAL_AUDIT_AMOUNT,
            },
          },
        ],
      }),
    },
    "order creation",
    fetchImpl,
  );

  if (typeof order.id !== "string" || !order.id || order.status !== "CREATED") {
    throw new Error("PayPal did not create a valid order");
  }
  return { id: order.id };
}

export function validatePaypalAuditOrder(order) {
  if (!order || order.intent !== "CAPTURE") {
    throw new Error("This PayPal order is not a valid TIKVARON audit order");
  }
  const units = order.purchase_units;
  if (!Array.isArray(units) || units.length !== 1) {
    throw new Error("This PayPal order has an invalid purchase structure");
  }
  const unit = units[0];
  if (unit.custom_id !== PAYPAL_AUDIT_CUSTOM_ID || unit.reference_id !== PAYPAL_AUDIT_CUSTOM_ID) {
    throw new Error("This PayPal order does not match the TIKVARON audit reference");
  }
  if (
    unit.amount?.currency_code !== PAYPAL_AUDIT_CURRENCY ||
    unit.amount?.value !== PAYPAL_AUDIT_AMOUNT
  ) {
    throw new Error("This PayPal order has an unexpected amount or currency");
  }
  if (order.status !== "APPROVED" && order.status !== "COMPLETED") {
    throw new Error("This PayPal order has not been approved by the payer");
  }
  return unit;
}

export async function capturePaypalOrder(config, orderId, fetchImpl = fetch) {
  if (typeof orderId !== "string" || !/^[A-Za-z0-9-]{10,64}$/.test(orderId)) {
    throw new Error("Invalid PayPal order reference");
  }
  const accessToken = await getAccessToken(config, fetchImpl);
  const order = await paypalRequest(
    config,
    accessToken,
    `/v2/checkout/orders/${encodeURIComponent(orderId)}`,
    { method: "GET" },
    "order verification",
    fetchImpl,
  );
  if (order.id !== orderId) throw new Error("PayPal order reference did not match the requested order");
  const unit = validatePaypalAuditOrder(order);

  if (order.status === "COMPLETED") {
    const existingCapture = unit.payments?.captures?.find((capture) => capture.status === "COMPLETED");
    if (
      !existingCapture?.id ||
      existingCapture.amount?.currency_code !== PAYPAL_AUDIT_CURRENCY ||
      existingCapture.amount?.value !== PAYPAL_AUDIT_AMOUNT
    ) {
      throw new Error("Completed PayPal order has no valid full-value capture");
    }
    return { orderId: order.id, captureId: existingCapture.id, status: "COMPLETED", alreadyCaptured: true };
  }

  const captured = await paypalRequest(
    config,
    accessToken,
    `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    { method: "POST", body: "{}" },
    "payment capture",
    fetchImpl,
  );
  const capture = captured.purchase_units?.[0]?.payments?.captures?.find((item) => item.status === "COMPLETED");
  if (
    captured.id !== orderId ||
    captured.status !== "COMPLETED" ||
    !capture?.id ||
    capture.amount?.currency_code !== PAYPAL_AUDIT_CURRENCY ||
    capture.amount?.value !== PAYPAL_AUDIT_AMOUNT
  ) {
    throw new Error("PayPal did not confirm the full audit payment");
  }

  return { orderId: captured.id, captureId: capture.id, status: "COMPLETED", alreadyCaptured: false };
}
