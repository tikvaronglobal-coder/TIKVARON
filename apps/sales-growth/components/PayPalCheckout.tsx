"use client";

import { useEffect, useRef, useState } from "react";

type PayPalConfig = {
  ready: boolean;
  clientId: string | null;
  environment: "sandbox" | "live";
  amount: string;
  currency: "USD";
};

type PayPalSession = {
  start: (
    options: { presentationMode: "auto" },
    orderPromise: Promise<{ orderId: string }>,
  ) => Promise<void>;
};

type PayPalSdkInstance = {
  findEligibleMethods: (options: { currencyCode: string; amount: string }) => Promise<{
    isEligible: (method: string) => boolean;
  }>;
  createPayPalOneTimePaymentSession: (options: {
    onApprove: (data: { orderId: string }) => Promise<void>;
    onCancel: () => void;
    onError: (error: unknown) => void;
  }) => Promise<PayPalSession>;
};

declare global {
  interface Window {
    paypal?: {
      createInstance: (options: { clientId: string; components: string[]; pageType: string }) => Promise<PayPalSdkInstance>;
    };
    __tikvaronPaypalSdkPromise?: Promise<void>;
  }
}

function loadPayPalSdk(environment: PayPalConfig["environment"]): Promise<void> {
  if (window.paypal?.createInstance) return Promise.resolve();
  if (window.__tikvaronPaypalSdkPromise) return window.__tikvaronPaypalSdkPromise;

  window.__tikvaronPaypalSdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = environment === "live"
      ? "https://www.paypal.com/web-sdk/v6/core"
      : "https://www.sandbox.paypal.com/web-sdk/v6/core";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("PayPal checkout could not be loaded"));
    document.head.appendChild(script);
  });
  return window.__tikvaronPaypalSdkPromise;
}

export default function PayPalCheckout() {
  const buttonContainer = useRef<HTMLDivElement>(null);
  const [proposalAccepted, setProposalAccepted] = useState(false);
  const [status, setStatus] = useState<"locked" | "loading" | "ready" | "processing" | "success" | "cancelled" | "error" | "unavailable">("locked");
  const [message, setMessage] = useState("A PayPal payment button will appear after the accepted-proposal check and account setup.");
  const [reference, setReference] = useState("");

  useEffect(() => {
    let active = true;
    let paypalButton: HTMLElement | null = null;
    let inProgress = false;
    let approvalReceived = false;

    if (!proposalAccepted) {
      setStatus("locked");
      setMessage("A PayPal payment button will appear after the accepted-proposal check and account setup.");
      if (buttonContainer.current) buttonContainer.current.replaceChildren();
      return () => { active = false; };
    }

    setStatus("loading");
    setMessage("Connecting securely to PayPal…");

    async function initializeCheckout() {
      const configResponse = await fetch("/api/paypal/config", { cache: "no-store" });
      const config = await configResponse.json() as PayPalConfig;
      if (!configResponse.ok || !config.ready || !config.clientId) {
        setStatus("unavailable");
        setMessage("PayPal checkout is not activated yet. Please contact tikvaron.global@gmail.com to arrange payment against your accepted proposal.");
        return;
      }

      await loadPayPalSdk(config.environment);
      if (!active || !window.paypal?.createInstance) return;

      const sdk = await window.paypal.createInstance({
        clientId: config.clientId,
        components: ["paypal-payments"],
        pageType: "checkout",
      });
      const methods = await sdk.findEligibleMethods({ currencyCode: config.currency, amount: config.amount });
      if (!active) return;
      if (!methods.isEligible("paypal")) {
        setStatus("unavailable");
        setMessage("PayPal is not currently available for this transaction or buyer location. Please contact us before attempting another payment method.");
        return;
      }

      const session = await sdk.createPayPalOneTimePaymentSession({
        onApprove: async ({ orderId }) => {
          inProgress = true;
          approvalReceived = true;
          paypalButton?.remove();
          setStatus("processing");
          setMessage("PayPal approved the payment. Confirming the capture securely…");
          const captureResponse = await fetch("/api/paypal/capture-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId }),
          });
          const capture = await captureResponse.json() as { status?: string; captureId?: string };
          if (!captureResponse.ok || capture.status !== "COMPLETED" || !capture.captureId) {
            throw new Error("Payment confirmation is still pending. Contact TIKVARON before retrying.");
          }
          if (active) {
            setReference(capture.captureId);
            setStatus("success");
            setMessage("Payment received and confirmed. Keep the reference below for your records. TIKVARON will begin the agreed work after confirming the accepted proposal and payment.");
          }
        },
        onCancel: () => {
          inProgress = false;
          if (active) {
            setStatus("cancelled");
            setMessage("Payment was cancelled. No completed payment was recorded by this checkout.");
          }
        },
        onError: () => {
          if (!approvalReceived) inProgress = false;
          if (active) {
            setStatus("error");
            setMessage(approvalReceived
              ? "We could not confirm the payment outcome. Do not pay again yet; contact tikvaron.global@gmail.com so we can check the PayPal transaction."
              : "PayPal could not open checkout. You may retry, or contact tikvaron.global@gmail.com for help.");
          }
        },
      });

      if (!active || !buttonContainer.current) return;
      paypalButton = document.createElement("paypal-button");
      paypalButton.setAttribute("type", "pay");
      paypalButton.setAttribute("aria-label", "Pay the TIKVARON audit invoice with PayPal");
      paypalButton.hidden = false;
      paypalButton.addEventListener("click", () => {
        if (!active || inProgress) return;
        inProgress = true;
        setStatus("processing");
        setMessage("Opening PayPal checkout…");
        const orderPromise = fetch("/api/paypal/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }).then(async (response) => {
          const result = await response.json() as { id?: string };
          if (!response.ok || !result.id) throw new Error("PayPal could not create the order");
          return { orderId: result.id };
        });
        void session.start({ presentationMode: "auto" }, orderPromise).catch(() => {
          inProgress = false;
          if (active) {
            setStatus("error");
            setMessage("Checkout could not be started. Please contact tikvaron.global@gmail.com before trying again.");
          }
        });
      });
      buttonContainer.current.replaceChildren(paypalButton);
      setStatus("ready");
      setMessage("Pay securely with PayPal. The amount is fixed server-side at $397.00 USD.");
    }

    void initializeCheckout().catch(() => {
      if (active) {
        setStatus("error");
        setMessage("PayPal checkout could not be loaded. Please contact tikvaron.global@gmail.com.");
      }
    });

    return () => {
      active = false;
      if (paypalButton) paypalButton.remove();
      if (buttonContainer.current) buttonContainer.current.replaceChildren();
    };
  }, [proposalAccepted]);

  const paymentComplete = status === "success";
  const paymentInProgress = status === "processing";

  return (
    <div style={{ marginTop: 28, padding: 26, background: "#fff", border: "1px solid #e5e6dc", borderRadius: 8 }}>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 12, color: "#182b22", fontSize: 14, lineHeight: 1.6 }}>
        <input
          type="checkbox"
          checked={proposalAccepted}
          disabled={paymentComplete || paymentInProgress}
          onChange={(event) => setProposalAccepted(event.target.checked)}
          style={{ marginTop: 4, width: 18, height: 18, accentColor: "#174b38" }}
        />
        <span>I have received and accepted a written TIKVARON proposal confirming this exact $397 USD Revenue Workflow Audit and its scope. I understand the accepted proposal governs the engagement.</span>
      </label>
      <div ref={buttonContainer} style={{ marginTop: 20, minHeight: 2 }} />
      <p role="status" aria-live="polite" style={{ color: paymentComplete ? "#174b38" : "#65746a", fontSize: 13, lineHeight: 1.6, marginBottom: 0 }}>
        {message}
      </p>
      {paymentComplete && reference && (
        <p style={{ color: "#182b22", fontSize: 13, fontWeight: 700, overflowWrap: "anywhere" }}>
          PayPal capture reference: {reference}
        </p>
      )}
      {paymentInProgress && <p style={{ color: "#65746a", fontSize: 12 }}>Do not close this page while PayPal is completing the transaction.</p>}
    </div>
  );
}
