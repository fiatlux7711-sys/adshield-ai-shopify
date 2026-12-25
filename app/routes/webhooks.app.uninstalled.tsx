import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);
  // A valid delivery is not necessarily for this subscribed route.
  if (topic !== "APP_UNINSTALLED") return new Response(null, { status: 400 });
  if (session) await db.session.deleteMany({ where: { shop } });
  return new Response();
};
