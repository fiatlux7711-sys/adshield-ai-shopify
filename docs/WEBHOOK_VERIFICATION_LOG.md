# Live webhook verification — evidence log

Gate: **real Shopify-delivered webhooks**, not just synthetic CLI triggers.
`shopify app webhook trigger` sends a payload directly to the local endpoint
and proves the handler + HMAC verification work, but it does not prove
Shopify's own infrastructure will register and deliver the subscription. Both
are required; this log records both, explicitly labeled.

Fill in one row per event. Do not paste full payload bodies or secrets —
topic, shop, status, and outcome are enough evidence.

## Legend

- **Source**: `synthetic` (CLI trigger) or `real` (fired by Shopify — an
  actual uninstall, actual scope change, actual customer request)
- **HMAC**: `valid` / `invalid` / `n/a` (CLI trigger without `--invalid-hmac`)
- **Result**: HTTP status returned + one line on what the handler did

## Synthetic delivery (`shopify app webhook trigger`)

| # | Timestamp | Topic | Source | HMAC | Result | Notes |
| - | --- | --- | --- | --- | --- | --- |
| 1 | 2026-08-29 (user-reported) | `app/uninstalled` | synthetic | valid | 200, no errors | |
| 2 | 2026-08-29 (user-reported) | `app/scopes_update` | synthetic | valid | 200, no errors | |
| 3 | 2026-08-29 (user-reported) | `customers/data_request` | synthetic | valid | 200, no errors | |
| 4 | 2026-08-29 (user-reported) | `customers/redact` | synthetic | valid | 200, no errors | |
| 5 | 2026-08-29 (user-reported) | `shop/redact` | synthetic | valid | 200, no errors | **this deleted the milestone's audit history for this shop** — see note below |

## Invalid HMAC (already verified in this session, recorded here for the same log)

| # | Timestamp | Topic | Source | HMAC | Result |
| - | --- | --- | --- | --- | --- |
| 6 | 2026-08-29 | `app/uninstalled` | synthetic (curl, bogus signature) | invalid | **401 rejected** — verified against a running server this session |

## Duplicate delivery

| # | Timestamp | Topic | Deliveries | Result | State after |
| - | --- | --- | --- | --- | --- |
| 7 | | | fired twice | | confirm second delivery is a no-op, not an error or a double-effect |

## Real Shopify-delivered events

| # | Timestamp | Topic | Shop | Webhook ID | HTTP status | Handler result | DB state after |
| - | --- | --- | --- | --- | --- | --- | --- |
| 8 | | `app/uninstalled` | | | | | sessions for this shop only — confirm no other shop's rows changed |
| 9 | | `app/uninstalled` (reinstall) | | n/a | | fresh session established, dashboard loads, scan re-run | six-product results still match the milestone table |

`customers/data_request`, `customers/redact` fire only on a real merchant or
Shopify-initiated request in production — there is no self-service way to
trigger the real event from a dev store, so synthetic delivery (rows 3–4
above) is the practical ceiling for those two outside of App Store review.

`shop/redact` fires ~48 hours after a real uninstall in production; it will
not arrive during this same session's uninstall/reinstall test. Do not wait
for it here — the synthetic trigger (row 5) is the coverage for this gate.

## Pass criteria (from the gate definition)

| Requirement | Evidence row(s) | Status |
| --- | --- | --- |
| Synthetic webhook, valid HMAC accepted | 1–5 | ✅ (user-reported: all five, 200, no errors) |
| Invalid HMAC rejected | 6 | ✅ (verified this session) |
| Duplicate delivery does not corrupt state | 7 | ⬜ |
| Real Shopify-delivered `app/uninstalled` received | 8 | ⬜ |
| Handler returns a successful response | 8 | ⬜ |
| Only the uninstalled shop is affected | 8 | ⬜ |
| Reinstall restores authentication/session | 9 | ⬜ |
| Six-product audit still matches after reinstall | 9 | ⬜ |

## Code-level facts already established (not requiring a live run to know)

Verified by reading `app/routes/webhooks.app.uninstalled.tsx` and
`webhooks.shop.redact.tsx`:

- Neither handler assumes a session exists. `app/uninstalled` guards its
  delete on `session` being present; `shop/redact` doesn't need to guard at
  all because `deleteMany` is a no-op on zero matching rows in either case.
  Firing either webhook when the session is already gone, or firing the same
  one twice, cannot throw for that reason.
- All deletes are scoped by `shop`, so a webhook for shop A cannot touch shop
  B's rows — this is a code guarantee, not something the live test discovers,
  though row 8 above is still where you confirm it against real data.

What the live run adds beyond this: proof that Shopify's infrastructure
actually delivers the event with a signature this app's `SHOPIFY_API_SECRET`
verifies, and that the CLI's tunnel/routing doesn't swallow it — neither of
which is knowable from source alone.

## Local SDK + database verification (Dec 25, 2026)

This is **synthetic local** evidence only, distinct from the genuine
Shopify-delivered events still required above. It uses the locked Shopify
SDK (shopify-api 14.0.1), actual route actions, generated Prisma client
and the shipped migrations applied to a disposable SQLite database.
The fixture signs artificial request bodies with a test-only secret,
uses two synthetic shop identifiers, denies fetch, and removes its
throwaway database. No merchant data, real credentials, or provider calls.

Reproduction on the previous `b25708509d93ee65bee5fef9ef4cfd0a69130c16`
draft: five valid/invalid signature/lifecycle scenarios passed, while five
separate valid-signature but incorrectly routed topic cases returned 200
instead of rejecting the wrong topic. In particular a mismatched topic
could reach a route's state-changing operation. All five handlers now
require their own expected SDK-normalized topic after authentication,
before app database mutation or acknowledgment. Existing uninstall,
scope update, customer compliance and shop redaction semantics are
otherwise unchanged. This guards accidental topic/route mismatch; it
does not claim the HMAC binds arbitrary request headers, prevents every
replay or proves actual provider delivery.

```
npm ci
npx prisma generate --schema prisma/schema.prisma
npm test -- app/lib/webhook-sdk.integration.test.ts
```

Verified local cases: genuine SDK validates correct fixture signature;
invalid signature gives 401 for all five routes; wrong topic gives 400
on each of five routes; duplicate uninstall/redaction returns 200 without
cross-shop effects; scope update touches only the authenticating offline
session; customer compliance acknowledgments leave data unchanged. Tests
verify actual database state and cascade behavior, not mocked arguments.
No actual Shopify installation, delivery subscription, uninstall/reinstall,
customer request, production database or read-only ads provider tested.
