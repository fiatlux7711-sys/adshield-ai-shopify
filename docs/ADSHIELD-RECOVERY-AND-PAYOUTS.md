# AdShield recovery and launch checkpoints

## Database recovery before production changes
The previous Render database, adshield-ai-db, expired on October 3, 2026. Its 14-day free-plan recovery window has passed, and the instance is not visible in the Render inventory. No backup has been verified. Do not treat an empty replacement as a restore. Check for an export or customer data to preserve before replacing production. Rehearse schema setup in an isolated PostgreSQL database, verify backup/restore, then record approval to connect the correct remaining production data. Do not use a different product's database.

## LLC identity
Prepare AdShield AI under Omnipresent Technologies LLC. Verify the app's owning Shopify Partner organization, business details, public support and mailing contact before publishing them. Legal text remains a draft pending review. Branding changes do not transfer ownership or rename the Shopify product.

## Payout and billing
Shopify Partner app proceeds are paid through Shopify/Hyperwallet. In the verified Dev Dashboard organization, use Organization settings > Payouts. Confirm that the available bank transfer method accepts the intended LLC-owned account and identify other apps paid through that organization before changing anything. Do not place routing numbers, account numbers, tax IDs or credentials in this repository. This is separate from a sale of the software asset. Keep merchant billing off until approved pricing, test billing, successful dev-store verification, and Shopify distribution requirements are satisfied.
