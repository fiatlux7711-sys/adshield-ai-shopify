import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";

// Deliberately health-only. No Shopify auth, merchant traffic or billing.
const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET" || request.url !== "/healthz") {
    response.writeHead(404).end();
    return;
  }
  try {
    await db.$transaction([
      db.session.count(),
      db.shopInstallation.count(),
      db.auditRun.count(),
      db.auditItem.count(),
    ]);
    response.writeHead(200, { "Content-Type": "application/json" }).end('{"ok":true}');
  } catch {
    response.writeHead(503, { "Content-Type": "application/json" }).end('{"ok":false}');
  }
});
server.listen(Number(process.env.PORT || 10000), "0.0.0.0");
process.once("SIGTERM", () => server.close(() => void db.$disconnect()));
