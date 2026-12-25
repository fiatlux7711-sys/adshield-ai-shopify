import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);
  // A valid delivery is not necessarily for this subscribed route.
  if (topic !== "SHOP_REDACT") return new Response(null, { status: 400 });
  await db.$transaction([
    db.auditRun.deleteMany({ where: { shop } }),
    db.shopInstallation.deleteMany({ where: { shop } }),
    db.session.deleteMany({ where: { shop } }),
  ]);
  return new Response(null, { status: 200 });
};
