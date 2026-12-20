# AdShield staging recovery

- The prior Render database expired; no backup was located. The staging database is a fresh baseline, not restored customer data.
- The company's Ad Shield AI Shopify app is separate from the one installed through the older organization. Do not repoint the old app, reuse its credentials, or modify that installation.
- The staging database is the dedicated Neon Free project `adshield-ai-staging` in Oregon with an `adshield` schema. Connection strings and passwords belong in Render secrets only.
- Staging DDL and synthetic validation below were executed against PostgreSQL 17. Defaults and cascade deletion passed; synthetic data was cleaned up.
- The free `adshield-ai-staging` Render service starts only the health probe with a read-only role. It builds the app and runs tests but does not start the Shopify application or handle any merchant data.
- Next: configure the company Shopify app with the staging origin and callbacks, install on a development store, configure a separate least-privilege login with schema usage and table CRUD (no DDL), then start the app without an automatic schema push. Prove one approved development-store scan. Never deploy the original production Shopify CLI config into the company app by accident. Public launch, billing, and payouts are out of scope for this private run.

## Staging-only bootstrap

Use only on a new, verified, empty staging database. Do not run on production. The statements mirror the current PostgreSQL Prisma models. The application generates string IDs and manages updatedAt values.

```sql
CREATE SCHEMA adshield;
CREATE TABLE adshield."Session" ("id" TEXT PRIMARY KEY,"shop" TEXT NOT NULL,"state" TEXT NOT NULL,"isOnline" BOOLEAN NOT NULL DEFAULT FALSE,"scope" TEXT,"expires" TIMESTAMP(3),"accessToken" TEXT NOT NULL,"userId" BIGINT,"firstName" TEXT,"lastName" TEXT,"email" TEXT,"accountOwner" BOOLEAN NOT NULL DEFAULT FALSE,"locale" TEXT,"collaborator" BOOLEAN DEFAULT FALSE,"emailVerified" BOOLEAN DEFAULT FALSE,"refreshToken" TEXT,"refreshTokenExpires" TIMESTAMP(3));
CREATE TABLE adshield."ShopInstallation" ("shop" TEXT PRIMARY KEY,"onboarded" BOOLEAN NOT NULL DEFAULT FALSE,"plan" TEXT NOT NULL DEFAULT 'FREE',"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE adshield."AuditRun" ("id" TEXT PRIMARY KEY,"shop" TEXT NOT NULL,"status" TEXT NOT NULL DEFAULT 'QUEUED',"totalItems" INTEGER NOT NULL DEFAULT 0,"processedItems" INTEGER NOT NULL DEFAULT 0,"flaggedItems" INTEGER NOT NULL DEFAULT 0,"critical" INTEGER NOT NULL DEFAULT 0,"high" INTEGER NOT NULL DEFAULT 0,"medium" INTEGER NOT NULL DEFAULT 0,"low" INTEGER NOT NULL DEFAULT 0,"overallScore" INTEGER NOT NULL DEFAULT 100,"aiEnhanced" BOOLEAN NOT NULL DEFAULT FALSE,"errorMessage" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"startedAt" TIMESTAMP(3),"completedAt" TIMESTAMP(3));
CREATE TABLE adshield."AuditItem" ("id" TEXT PRIMARY KEY,"auditRunId" TEXT NOT NULL,"shop" TEXT NOT NULL,"resourceType" TEXT NOT NULL DEFAULT 'PRODUCT',"resourceId" TEXT NOT NULL,"resourceTitle" TEXT NOT NULL,"riskScore" INTEGER NOT NULL DEFAULT 0,"severity" TEXT NOT NULL DEFAULT 'PASS',"issueCount" INTEGER NOT NULL DEFAULT 0,"issuesJson" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "AuditItem_auditRunId_fkey" FOREIGN KEY ("auditRunId") REFERENCES adshield."AuditRun"("id") ON DELETE CASCADE ON UPDATE CASCADE);
CREATE INDEX "AuditRun_shop_createdAt_idx" ON adshield."AuditRun"("shop","createdAt");
CREATE INDEX "AuditRun_status_idx" ON adshield."AuditRun"("status");
CREATE INDEX "AuditItem_shop_resourceId_idx" ON adshield."AuditItem"("shop","resourceId");
CREATE INDEX "AuditItem_auditRunId_severity_idx" ON adshield."AuditItem"("auditRunId","severity");
```

## Render build order

The suite includes real SQLite integration tests and mocked AI tests. Run these before generating the PostgreSQL client, with deployment connection and AI settings unset in the test process only. The health-only runtime still uses PostgreSQL and AI remains disabled in staging.

```sh
npm ci && npm run db:check-pg && npx prisma generate --schema prisma/schema.prisma && env -u DATABASE_URL -u ADSHIELD_AI_ENABLED -u OPENAI_API_KEY npm test && npm run db:generate:pg && npm run build
```
