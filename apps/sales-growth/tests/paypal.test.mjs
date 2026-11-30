import test from "node:test";
import assert from "node:assert/strict";
import {
  PAYPAL_AUDIT_AMOUNT,
  PAYPAL_AUDIT_CURRENCY,
  PAYPAL_AUDIT_CUSTOM_ID,
  capturePaypalOrder,
  createPaypalOrder,
  getPaypalConfig,
  isSameOriginRequest,
  isPaypalConfigAllowed,
  validatePaypalAuditOrder,
} from "../lib/paypal.mjs";

const config = { clientId: "sandbox-client", clientSecret: "sandbox-secret", environment: "sandbox" };
function response(data, ok = true, status = 200) {
  return { ok, status, json: async () => data };
}
function validOrder(status = "APPROVED", overrides = {}) {
  return {
    id: "ORDER1234567890",
    intent: "CAPTURE",
    status,
    purchase_units: [{
      reference_id: PAYPAL_AUDIT_CUSTOM_ID,
      custom_id: PAYPAL_AUDIT_CUSTOM_ID,
      amount: { currency_code: "USD", value: "397.00" },
      ...overrides,
    }],
  };
}

test("PayPal defaults to sandbox and does not invent credentials", () => {
  assert.deepEqual(getPaypalConfig({}), { clientId: "", clientSecret: "", environment: "sandbox", deploymentEnvironment: "" });
  assert.equal(getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "live" }).environment, "live");
  assert.equal(getPaypalConfig({ PAYPAL_ENVIRONMENT: "typo" }).environment, "sandbox");
});


test("deployment mode prevents sandbox credentials from enabling live production checkout", () => {
  const sandboxPreview = getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "sandbox", VERCEL_ENV: "preview" });
  const sandboxProduction = getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "sandbox", VERCEL_ENV: "production" });
  const livePreview = getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "live", VERCEL_ENV: "preview" });
  const liveProduction = getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "live", VERCEL_ENV: "production" });
  assert.equal(isPaypalConfigAllowed(sandboxPreview), true);
  assert.equal(isPaypalConfigAllowed(sandboxProduction), false);
  assert.equal(isPaypalConfigAllowed(livePreview), false);
  assert.equal(isPaypalConfigAllowed(liveProduction), true);
});

test("same-origin validation rejects absent, malformed, and foreign origins", () => {
  assert.equal(isSameOriginRequest("https://tikvaron.example/api/paypal/create-order", "https://tikvaron.example"), true);
  assert.equal(isSameOriginRequest("https://tikvaron.example/api/paypal/create-order", "https://attacker.example"), false);
  assert.equal(isSameOriginRequest("https://tikvaron.example/api/paypal/create-order", null), false);
  assert.equal(isSameOriginRequest("not-a-url", "also-not-a-url"), false);
});

test("server-created order always uses the fixed $397 USD audit SKU", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/v1/oauth2/token")) return response({ access_token: "temporary-access-token" });
    return response({ id: "ORDER1234567890", status: "CREATED" });
  };
  const order = await createPaypalOrder(config, fetchImpl);
  assert.deepEqual(order, { id: "ORDER1234567890" });
  const createCall = calls[1];
  assert.equal(createCall.url, "https://api-m.sandbox.paypal.com/v2/checkout/orders");
  const body = JSON.parse(createCall.options.body);
  assert.equal(body.intent, "CAPTURE");
  assert.deepEqual(body.purchase_units[0].amount, { currency_code: PAYPAL_AUDIT_CURRENCY, value: PAYPAL_AUDIT_AMOUNT });
  assert.equal(body.purchase_units[0].custom_id, PAYPAL_AUDIT_CUSTOM_ID);
  assert.equal(body.purchase_units[0].amount.value, "397.00");
});

test("audit order verification rejects wrong product, amount, currency, and unapproved status", () => {
  assert.equal(validatePaypalAuditOrder(validOrder()).custom_id, PAYPAL_AUDIT_CUSTOM_ID);
  assert.throws(() => validatePaypalAuditOrder(validOrder("CREATED")), /not been approved/);
  assert.throws(() => validatePaypalAuditOrder(validOrder("APPROVED", { custom_id: "OTHER" })), /does not match/);
  assert.throws(() => validatePaypalAuditOrder(validOrder("APPROVED", { amount: { currency_code: "KES", value: "397.00" } })), /unexpected amount/);
  assert.throws(() => validatePaypalAuditOrder(validOrder("APPROVED", { amount: { currency_code: "USD", value: "1.00" } })), /unexpected amount/);
  assert.throws(() => validatePaypalAuditOrder({ ...validOrder(), purchase_units: [validOrder().purchase_units[0], validOrder().purchase_units[0]] }), /invalid purchase structure/);
});

test("capture verifies the PayPal order before capturing and confirms the exact payment", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/v1/oauth2/token")) return response({ access_token: "temporary-access-token" });
    if (url.endsWith("/v2/checkout/orders/ORDER1234567890")) return response(validOrder());
    if (url.endsWith("/capture")) {
      return response({
        id: "ORDER1234567890", status: "COMPLETED",
        purchase_units: [{ payments: { captures: [{
          id: "CAPTURE123456", status: "COMPLETED", amount: { currency_code: "USD", value: "397.00" },
        }] } }],
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };
  const result = await capturePaypalOrder(config, "ORDER1234567890", fetchImpl);
  assert.deepEqual(result, { orderId: "ORDER1234567890", captureId: "CAPTURE123456", status: "COMPLETED", alreadyCaptured: false });
  assert.equal(calls.filter((call) => call.url.endsWith("/capture")).length, 1);
  assert.equal(calls.filter((call) => call.url.endsWith("/v1/oauth2/token")).length, 1);
});

test("capture rejects tampered orders before the capture request", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.endsWith("/v1/oauth2/token")) return response({ access_token: "temporary-access-token" });
    return response(validOrder("APPROVED", { amount: { currency_code: "USD", value: "12.00" } }));
  };
  await assert.rejects(() => capturePaypalOrder(config, "ORDER1234567890", fetchImpl), /unexpected amount/);
  assert.equal(calls.some((url) => url.endsWith("/capture")), false);
});

test("capture is idempotent for a verified full-value completed order", async () => {
  const fetchImpl = async (url) => {
    if (url.endsWith("/v1/oauth2/token")) return response({ access_token: "temporary-access-token" });
    return response({
      ...validOrder("COMPLETED"),
      purchase_units: [{
        ...validOrder().purchase_units[0],
        payments: { captures: [{ id: "CAPTURE123456", status: "COMPLETED", amount: { currency_code: "USD", value: "397.00" } }] },
      }],
    });
  };
  const result = await capturePaypalOrder(config, "ORDER1234567890", fetchImpl);
  assert.equal(result.alreadyCaptured, true);
  assert.equal(result.captureId, "CAPTURE123456");
});

test("capture rejects malformed order IDs and missing credentials", async () => {
  await assert.rejects(() => capturePaypalOrder(config, "bad", async () => { throw new Error("network should not run"); }), /Invalid PayPal order reference/);
  await assert.rejects(() => createPaypalOrder(getPaypalConfig({}), async () => { throw new Error("network should not run"); }), /not configured/);
  const blockedProductionSandbox = getPaypalConfig({ PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENVIRONMENT: "sandbox", VERCEL_ENV: "production" });
  await assert.rejects(() => createPaypalOrder(blockedProductionSandbox, async () => { throw new Error("network should not run"); }), /do not match/);
});
