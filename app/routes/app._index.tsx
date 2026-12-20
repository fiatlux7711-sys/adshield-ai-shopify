import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs, MetaFunction } from "react-router";
import { Form, redirect, useLoaderData, useNavigation } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { createQueuedAuditRun, resolveScanLimit } from "../lib/product-scan.server";
import { enqueueAuditRun } from "../lib/audit-queue.server";
import { ADSHIELD_FEEDBACK_LINK } from "../lib/contact";
import { logger } from "../lib/logger.server";

export const meta: MetaFunction = () => [{ title: "Dashboard · AdShield AI" }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  try {
    const installation = await db.shopInstallation.upsert({
      where: { shop: session.shop },
      update: {},
      create: { shop: session.shop },
    });
    logger.info("installation.persisted", { shop: session.shop, createdAt: installation.createdAt });
  } catch (error) {
    logger.error("installation.persist_failed", { shop: session.shop, error });
    throw error;
  }

  const [latest, completed] = await Promise.all([
    db.auditRun.findFirst({ where: { shop: session.shop }, orderBy: { createdAt: "desc" } }),
    db.auditRun.findFirst({
      where: { shop: session.shop, status: "COMPLETE" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    latest,
    completed,
    scanLimit: resolveScanLimit(),
    aiEnabled: Boolean(process.env.AI_GATEWAY_API_KEY) && process.env.ADSHIELD_AI_ENABLED !== "false",
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  if (form.get("intent") !== "scan") return null;

  // Enqueue and redirect immediately — the scan itself runs in the background
  // so a large catalog never holds this request open (handoff §16).
  //
  // If a scan is already queued or running for this shop, send the merchant
  // to that one instead of starting a second concurrent full-catalogue scan.
  const { run, created } = await createQueuedAuditRun(session.shop);
  if (created) enqueueAuditRun(run.id, session.shop);
  return redirect(`/app/audit/${run.id}`);
};

function toneFor(score: number): "success" | "warning" | "critical" | "info" {
  if (score >= 90) return "success";
  if (score >= 70) return "info";
  if (score >= 50) return "warning";
  return "critical";
}

export default function Dashboard() {
  const { latest, completed, scanLimit, aiEnabled } = useLoaderData<typeof loader>();
  const nav = useNavigation();
  const starting = nav.state !== "idle" && nav.formData?.get("intent") === "scan";
  const inProgress = latest?.status === "QUEUED" || latest?.status === "RUNNING";
  const failed = latest?.status === "FAILED";
  const scoreEligible = completed && completed.totalItems > 0;

  return (
    <s-page heading="AdShield AI">
      <s-section heading="See what to fix before you advertise">
        <s-stack direction="block" gap="base">
          <s-badge tone="info">Read-only scan</s-badge>
          <s-paragraph>
            Scan up to {scanLimit} Shopify products for marketing claims that may need evidence or clearer wording.
            No credit card or ad account is needed to start. AdShield won’t edit your products or change your ads.
          </s-paragraph>
          {inProgress && latest ? (
            <s-link href={`/app/audit/${latest.id}`}>View scan progress</s-link>
          ) : (
            <Form method="post">
              <input type="hidden" name="intent" value="scan" />
              <s-button type="submit" variant="primary" {...(starting ? { loading: true } : {})}>
                {starting ? "Starting scan…" : failed ? "Retry product scan" : completed ? "Scan products again" : "Scan my products"}
              </s-button>
            </Form>
          )}
          {failed && latest ? (
            <s-paragraph>
              The latest scan didn’t finish. <s-link href={`/app/audit/${latest.id}`}>See scan details</s-link> or retry above.
            </s-paragraph>
          ) : null}
        </s-stack>
      </s-section>

      {completed ? (
        <s-section heading="Last completed scan">
          <s-stack direction="block" gap="base">
            {scoreEligible ? (
              <s-stack direction="inline" gap="base">
                <s-box padding="base" borderWidth="base" borderRadius="base">
                  <s-heading>{completed.flaggedItems} of {completed.totalItems}</s-heading>
                  <s-paragraph>Scanned products flagged for review</s-paragraph>
                </s-box>
                <s-box padding="base" borderWidth="base" borderRadius="base">
                  <s-heading>{completed.critical + completed.high}</s-heading>
                  <s-paragraph>High-priority or critical findings</s-paragraph>
                </s-box>
                <s-box padding="base" borderWidth="base" borderRadius="base">
                  <s-badge tone={toneFor(completed.overallScore)}>{completed.overallScore}/100</s-badge>
                  <s-paragraph>Copy screening score</s-paragraph>
                </s-box>
              </s-stack>
            ) : (
              <s-paragraph>No products were scanned, so there’s no score to show.</s-paragraph>
            )}
            <s-link href={`/app/audit/${completed.id}`}>Open completed report</s-link>
          </s-stack>
        </s-section>
      ) : null}

      <s-section heading="What the scan checks">
        <s-paragraph>
          Product titles, descriptions and SEO copy for claims about health, guarantees, scarcity, the environment,
          earnings and testimonials. {aiEnabled ? "AI-assisted review is available." : "This scan uses rules-based checks."}
        </s-paragraph>
        <s-paragraph>
          Findings are suggestions for review, not legal advice or a guarantee of ad approval.
          This scan does not measure ad spend, fraud, or chargebacks.
        </s-paragraph>
      </s-section>
      <s-section heading="Help improve AdShield">
        <s-paragraph>Tell us what worked, what was confusing, or what you wish the scan checked. Please don’t include customer data or credentials.</s-paragraph>
        <s-link href={ADSHIELD_FEEDBACK_LINK}>Leave feedback by email</s-link>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (args) => boundary.headers(args);
