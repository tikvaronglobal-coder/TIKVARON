import type { Metadata } from "next";
import PayPalCheckout from "../../../components/PayPalCheckout";

export const metadata: Metadata = {
  title: "Pay for an Accepted Revenue Workflow Audit | TIKVARON Global",
  description: "Secure PayPal payment for a previously accepted TIKVARON Global Revenue Workflow Audit proposal.",
  robots: { index: false, follow: false },
};

export default function RevenueWorkflowAuditPaymentPage() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="/">TIKVARON<span>GLOBAL</span></a>
        <nav><a href="/revenue-workflow-audit">Audit details</a><a href="mailto:tikvaron.global@gmail.com">Contact</a></nav>
      </header>
      <article className="prose">
        <p className="eyebrow">SECURE PAYMENT · PAYPAL</p>
        <h1>Complete your accepted audit payment.</h1>
        <p className="dek">TIKVARON Global Revenue Workflow Audit</p>
        <p style={{ font: "400 30px Georgia", color: "#174b38" }}>$397 USD</p>
        <p>This payment page is for a business that has already completed discovery and received a written proposal from TIKVARON Global. Do not pay here unless the proposal you accepted confirms the same $397 fee and scope.</p>
        <p>The audit covers one business unit and one agreed primary sales workflow. Work begins only after the written proposal is accepted and payment is confirmed. Your accepted proposal governs the scope, timing, and applicable cancellation or refund arrangements.</p>
        <PayPalCheckout />
        <p className="small-note" style={{ marginTop: 24 }}>PayPal processes the payment details directly. TIKVARON receives the transaction status and reference needed to reconcile the payment. For payment questions, contact <a href="mailto:tikvaron.global@gmail.com">tikvaron.global@gmail.com</a>.</p>
      </article>
      <footer className="site-footer"><a className="brand" href="/">TIKVARON<span>GLOBAL</span></a><small>© 2026 TIKVARON Global.</small></footer>
    </main>
  );
}
