import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic } = await authenticate.webhook(request);
  // A valid delivery is not necessarily for this subscribed route.
  if (topic !== "CUSTOMERS_DATA_REQUEST") return new Response(null, { status: 400 });
  return new Response(null, { status: 200 });
};
