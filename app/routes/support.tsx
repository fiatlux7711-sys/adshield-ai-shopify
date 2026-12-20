import { ADSHIELD_CONTACT_EMAIL, ADSHIELD_FEEDBACK_LINK } from "../lib/contact";

export default function Support() {
  return <main style={{ maxWidth: 760, margin: "40px auto", padding: 20, fontFamily: "system-ui" }}>
    <h1>AdShield AI Support</h1>
    <p>For help, email <a href={`mailto:${ADSHIELD_CONTACT_EMAIL}`}>{ADSHIELD_CONTACT_EMAIL}</a>. To leave a comment about the tool, <a href={ADSHIELD_FEEDBACK_LINK}>email AdShield feedback</a>.</p>
    <h2>Before contacting support</h2>
    <ol><li>Confirm the app is still installed and has product read access.</li><li>Record the store domain, audit time, and error shown.</li><li>Do not email Shopify access tokens, API secrets, customer information, or passwords.</li></ol>
    <h2>Common questions</h2>
    <p><strong>Does a pass guarantee compliance?</strong> No. A pass only means the enabled checks did not identify a risk.</p>
    <p><strong>Does AdShield edit products?</strong> No. The free beta is read-only.</p>
    <p><strong>Is AI required?</strong> No. Deterministic screening works without an AI provider.</p>
    <p><strong>How do I delete data?</strong> Uninstall the app or email support for an earlier deletion request.</p>
  </main>;
}
