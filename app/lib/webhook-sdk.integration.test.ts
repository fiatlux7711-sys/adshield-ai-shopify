import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionFunctionArgs } from "react-router";

// Actual pinned Shopify SDK webhook authentication and actual Prisma queries,
// using *only* synthetic local data and a throwaway SQLite database. No real
// merchant identity, credentials, provider calls, or production connection.
const testDir = mkdtempSync(path.join(tmpdir(), "adshield-webhook-sdk-"));
const databaseUrl = "file:" + path.join(testDir, "sdk.sqlite");
const secret = "synthetic-fixture-secret-only-no-real-shopify-access";
const SHOP_A = "adshield-fixture-a.myshopify.com";
const SHOP_B = "adshield-fixture-b.myshopify.com";
const noNetwork = vi.fn(async () => {
  throw new Error("Network forbidden in local webhook SDK fixture");
});
let db: typeof import("../db.server").default;
let handlers: Record<string, (args: ActionFunctionArgs) => Promise<Response>>;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", databaseUrl);
  vi.stubEnv("SHOPIFY_API_KEY", "0123456789abcdef0123456789abcdef");
  vi.stubEnv("SHOPIFY_API_SECRET", secret);
  vi.stubEnv("SHOPIFY_APP_URL", "https://adshield-fixture.invalid");
  vi.stubEnv("SCOPES", "read_products");
  vi.stubEnv("SHOP_CUSTOM_DOMAIN", "");
  vi.stubEnv("ADSHIELD_AI_ENABLED", "false");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubGlobal("fetch", noNetwork);
  execFileSync(path.join(process.cwd(), "node_modules", ".bin", "prisma"), ["migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
  ({ default: db } = await import("../db.server"));
  handlers = {
    "app/uninstalled": (await import("../routes/webhooks.app.uninstalled")).action,
    "app/scopes_update": (await import("../routes/webhooks.app.scopes_update")).action,
    "shop/redact": (await import("../routes/webhooks.shop.redact")).action,
    "customers/redact": (await import("../routes/webhooks.customers.redact")).action,
    "customers/data_request": (await import("../routes/webhooks.customers.data_request")).action,
  };
});

afterAll(async () => {
  try {
    expect(noNetwork).not.toHaveBeenCalled();
  } finally {
    await db?.$disconnect();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    rmSync(testDir, { recursive: true, force: true });
  }
});

async function seed(shop: string) {
  await db.shopInstallation.create({ data: { shop } });
  const run = await db.auditRun.create({ data: { shop, status: "COMPLETE", totalItems: 1 } });
  await db.auditItem.create({
    data: { shop, auditRunId: run.id, resourceId: "synthetic-item", resourceTitle: "Fixture", issuesJson: "[]" },
  });
  await db.session.createMany({
    data: [
      { id: "offline_" + shop, shop, state: "fixture", scope: "read_products", accessToken: "fixture-only-offline" },
      { id: "online_" + shop, shop, state: "fixture", scope: "read_products", accessToken: "fixture-only-online", isOnline: true },
    ],
  });
}

beforeEach(async () => {
  await db.auditItem.deleteMany();
  await db.auditRun.deleteMany();
  await db.session.deleteMany();
  await db.shopInstallation.deleteMany();
  await seed(SHOP_A);
  await seed(SHOP_B);
});

function request(route: string, topic = route, valid = true, payload: unknown = {}) {
  const raw = JSON.stringify(payload);
  const signature = createHmac("sha256", valid ? secret : "different-fixture-secret").update(raw).digest("base64");
  return new Request("https://adshield-fixture.invalid/webhooks/" + route, {
    method: "POST", body: raw,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Hmac-Sha256": signature,
      "X-Shopify-Shop-Domain": SHOP_A,
      "X-Shopify-Topic": topic,
      "X-Shopify-API-Version": "2026-07",
      "X-Shopify-Webhook-Id": "11111111-1111-4111-8111-111111111111",
    },
  });
}
async function deliver(route: string, topic = route, valid = true, payload: unknown = {}) {
  try {
    const result = await handlers[route]({ request: request(route, topic, valid, payload), params: {}, context: {} } as ActionFunctionArgs);
    return result.status;
  } catch(error) {
    if (error instanceof Response) return error.status;
    throw error;
  }
}
async function state(shop: string) {
  return {
    sessions: await db.session.count({ where: { shop } }),
    installations: await db.shopInstallation.count({ where: { shop } }),
    runs: await db.auditRun.count({ where: { shop } }),
    items: await db.auditItem.count({ where: { shop } }),
  };
}
const original = { sessions: 2, installations: 1, runs: 1, items: 1 };

describe("real Shopify SDK local webhook acceptance", () => {
  it("valid signed uninstallation and duplicate keep the other tenant and historical audit intact", async () => {
    expect(await deliver("app/uninstalled")).toBe(200);
    expect(await deliver("app/uninstalled")).toBe(200);
    expect(await state(SHOP_A)).toEqual({ ...original, sessions: 0 });
    expect(await state(SHOP_B)).toEqual(original);
  });
  it("valid signed shop redaction and duplicate removes only that shop and cascades its items", async () => {
    expect(await deliver("shop/redact")).toBe(200);
    expect(await deliver("shop/redact")).toBe(200);
    expect(await state(SHOP_A)).toEqual({ sessions: 0, installations: 0, runs: 0, items: 0 });
    expect(await state(SHOP_B)).toEqual(original);
  });
  it("valid signed scope update changes only the authenticating offline session", async () => {
    expect(await deliver("app/scopes_update", "app/scopes_update", true, { current: ["read_products", "read_orders"] })).toBe(200);
    expect((await db.session.findUniqueOrThrow({ where: { id: "offline_" + SHOP_A } })).scope).toBe("read_products,read_orders");
    expect((await db.session.findUniqueOrThrow({ where: { id: "online_" + SHOP_A } })).scope).toBe("read_products");
    expect((await db.session.findUniqueOrThrow({ where: { id: "offline_" + SHOP_B } })).scope).toBe("read_products");
  });
  it("valid customer compliance requests acknowledge without modifying stores", async () => {
    expect(await deliver("customers/data_request")).toBe(200);
    expect(await deliver("customers/redact")).toBe(200);
    expect(await state(SHOP_A)).toEqual(original);
    expect(await state(SHOP_B)).toEqual(original);
  });
  it("rejects invalid signature across all existing webhook routes without state changes", async () => {
    for (const route of Object.keys(handlers)) expect(await deliver(route, route, false)).toBe(401);
    expect(await state(SHOP_A)).toEqual(original);
    expect(await state(SHOP_B)).toEqual(original);
  });
  it.each(["app/uninstalled", "app/scopes_update", "shop/redact", "customers/redact", "customers/data_request"])(
    "rejects a signed but misrouted topic at %s without state changes",
    async (route) => {
      const otherTopic = route === "customers/data_request" ? "customers/redact" : "customers/data_request";
      const response = await deliver(route, otherTopic, true, { current: ["read_orders"] });
      expect(response).toBe(400);
      expect(await state(SHOP_A)).toEqual(original);
      expect(await state(SHOP_B)).toEqual(original);
      expect((await db.session.findUniqueOrThrow({ where: { id: "offline_" + SHOP_A } })).scope).toBe("read_products");
    },
  );
});
