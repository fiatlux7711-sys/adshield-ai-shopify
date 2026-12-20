import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { data, useLoaderData } from "react-router";
import db from "../db.server";
import { authenticate } from "../shopify.server";
import { canViewOwnerExperience } from "../lib/owner-access.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const context = await authenticate.admin(request);
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (!canViewOwnerExperience(context)) {
    throw new Response("Not found", { status: 404, headers });
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const window = { createdAt: { gte: since } };
  const [newStoreRecords, rows] = await Promise.all([
    db.shopInstallation.count({ where: window }),
    db.auditRun.groupBy({ by: ["status"], where: window, _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(rows.map(({ status, _count }) => [status, _count._all]));
  const completed = counts.COMPLETE ?? 0;
  const failed = counts.FAILED ?? 0;
  const inProgress = (counts.QUEUED ?? 0) + (counts.RUNNING ?? 0);
  return data({ newStoreRecords, completed, failed, inProgress }, { headers });
}

export const headers: HeadersFunction = (args) => {
  const merged = new Headers(boundary.headers(args));
  merged.set("Cache-Control", "private, no-store");
  merged.set("X-Robots-Tag", "noindex");
  return merged;
};

export default function OwnerExperience() {
  const { newStoreRecords, completed, failed, inProgress } = useLoaderData<typeof loader>();
  const finished = completed + failed;
  return (
    <s-page heading="AdShield experience overview">
      <s-section heading="Last 7 days">
        <s-paragraph>Internal only. Counts come from scans and store records; they are not individual user tracking.</s-paragraph>
        <s-stack direction="inline" gap="base">
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>{newStoreRecords}</s-heading><s-paragraph>New store records</s-paragraph>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>{completed}</s-heading><s-paragraph>Completed scans</s-paragraph>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>{failed}</s-heading><s-paragraph>Failed scans</s-paragraph>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>{inProgress}</s-heading><s-paragraph>Queued or running</s-paragraph>
          </s-box>
        </s-stack>
        <s-paragraph>
          {finished ? `Completion rate among finished scans: ${Math.round(100 * completed / finished)}%.` : "No finished scans in this period."}
        </s-paragraph>
      </s-section>
      <s-section heading="Merchant feedback">
        <s-paragraph>Comments sent through Leave feedback go to the AdShield support inbox, not into this dashboard.</s-paragraph>
      </s-section>
    </s-page>
  );
}
