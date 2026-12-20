# AdShield AI product and launch roadmap

## Product direction

AdShield starts as a Shopify product-copy risk scanner. It should deliver a useful first finding before a card, extra integrations, or complex setup. Longer term, test whether read-only monitoring of actual ad-account activity is valuable. Copy risk, potential wasted spend, invalid clicks, and chargebacks are different signals: never imply one proves another.

## 1. First scan (current release slice)

- Open the installed Shopify app, show one scan action, and state the scope and actual cap.
- Scan connected catalog copy read-only. Show products checked and flagged, high-priority findings, the evidence phrase, and suggested next actions. Don't show a default success score while queued, failed, or when no products were scanned.
- Prove a complete development-store install → one scan → report with a flagged example, a clean example, and no product edits. Record elapsed time after install to the first usable finding; aim for under 60 seconds on a small test catalog, not a marketing guarantee.
- Build a no-login preview with labeled synthetic data and no external calls. Real store or ad-account reports require permission; a public URL alone cannot reveal spend or bot clicks.

## 2. Read-only ad monitoring

- Add one provider first, selected by test merchants, through platform-approved OAuth using minimal read-only permissions. Verify account and workspace ownership, grant and revocation, and allowed data use.
- Use up to 30 days of authorized data where available. Lead with the strongest substantiated finding and state dates, coverage, rule, and confidence. Separate measured spend on a flagged segment from estimated avoidable loss. No invented savings or classification of invalid traffic based only on low conversion.
- Shopify order/dispute data, if later required, is a separate opt-in scope and approval. No write access, pixels, or automated campaign changes in the beta. No saving or reporting cross-shop data.
- Keep monitor mode the default. A future automated-action pilot needs separate permission, precise account and campaign limits, audit history, dry runs, a shutoff, and human approval before real changes are enabled.

## 3. Private beta and launch

- Start with a bounded free pilot and no credit card. Ask a few merchants or agency partners whether they found a fix worth acting on and came back for a second audit.
- Keep subscription, savings-share, pricing tiers, and agency incentives as hypotheses. Do not bill based on estimated savings or promise free lifetime access.
- After app review prerequisites and the private pilot are verified, prepare a search-friendly listing and a short demo. Use community outreach only where rules allow and after the owner approves the message. No public listing, outreach, billing, or payout changes are part of this build.

## Internal experience and merchant comments

- **Leave feedback by email** opens a draft to omnipresenttechnologiesllc@gmail.com. It does not silently send mail, publish comments, or collect store/customer details. Comments stay in the support inbox; the experience dashboard does not ingest the inbox.
- **Experience overview** reports only seven-day aggregates: new store records, completed and failed scans, queued/running scans, and the completion rate among finished scans. It does not show user identities, domains, product descriptions, token data, or individual activities.
- Keep the route disabled until the company development store and the intended Shopify operator are verified. Configure exact `ADSHIELD_OWNER_SHOP` (myshopify domain) and `ADSHIELD_OWNER_USER_ID` (verified Shopify session-token subject) on the private test deployment, never guess them. Both must match the Shopify-authenticated session. Prove a valid operator can load it and that another staff user and a different store cannot.
- Public feedback posting, inbox-to-dashboard synchronization, and automatic replies are not enabled.

## 4. Plugin (after the core app is complete)

- Start plugin development only after the agreed core scope is implemented and verified end to end: Shopify install and first scan, report and rescan, private owner dashboard and feedback, and the agreed read-only ad-monitoring flow. Close the release blockers that apply to the core app first.
- Choose the plugin host and first workflow with the owner before building. Default candidate: connect an existing AdShield account, run an authorized read-only scan, and return a short summary with a link to the full report.
- Reuse AdShield's authenticated backend and consent controls rather than duplicating scanner logic or data. Require explicit scopes and revocable access; do not expose store data to a host by default or add campaign-changing permissions.
- Verify the private plugin with the owner before any release. No plugin build, public listing, billing, or launch is authorized by this roadmap entry alone.
