import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { payload, session, topic } = await authenticate.webhook(request);
  // A valid delivery is not necessarily for this subscribed route.
  if (topic !== "APP_SCOPES_UPDATE") return new Response(null, { status: 400 });
  const current = payload.current as string[];
  if (session) {
    await db.session.update({ where: { id: session.id }, data: { scope: current.toString() } });
  }
  return new Response();
};
