import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { admin, count, groupBy } = vi.hoisted(() => ({
  admin: vi.fn(), count: vi.fn(), groupBy: vi.fn(),
}));
vi.mock("../shopify.server", () => ({ authenticate: { admin } }));
vi.mock("../db.server", () => ({ default: {
  shopInstallation: { count }, auditRun: { groupBy },
} }));

const request = () => ({ request: new Request("https://app.example/app/owner-experience"), params: {}, context: {} });
const shop = "owner-dev.myshopify.com";
const owner = { session: { shop }, sessionToken: { dest: `https://${shop}`, sub: "1234" } };

describe("owner experience dashboard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("ADSHIELD_OWNER_SHOP", shop);
    vi.stubEnv("ADSHIELD_OWNER_USER_ID", "1234");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["another merchant", { ...owner, session: { shop: "other.myshopify.com" } }],
    ["another staff member", { ...owner, sessionToken: { ...owner.sessionToken, sub: "9999" } }],
    ["wrong token destination", { ...owner, sessionToken: { ...owner.sessionToken, dest: "https://other.myshopify.com" } }],
    ["no verified token", { session: owner.session }],
  ])("denies %s before querying counts", async (_label, context) => {
    admin.mockResolvedValue(context);
    const { loader } = await import("./app.owner-experience");
    await expect(loader(request() as Parameters<typeof loader>[0])).rejects.toMatchObject({ status: 404 });
    expect(count).not.toHaveBeenCalled();
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("stays disabled without an explicitly configured operator", async () => {
    vi.stubEnv("ADSHIELD_OWNER_USER_ID", "");
    admin.mockResolvedValue(owner);
    const { loader } = await import("./app.owner-experience");
    await expect(loader(request() as Parameters<typeof loader>[0])).rejects.toMatchObject({ status: 404 });
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("returns private, recent aggregate counts only for the configured operator", async () => {
    admin.mockResolvedValue(owner);
    count.mockResolvedValue(3);
    groupBy.mockResolvedValue([{ status: "COMPLETE", _count: { _all: 4 } },
      { status: "FAILED", _count: { _all: 2 } }, { status: "RUNNING", _count: { _all: 1 } }]);
    const { loader } = await import("./app.owner-experience");
    const result = await loader(request() as Parameters<typeof loader>[0]);
    expect(result.data).toEqual({ newStoreRecords: 3, completed: 4, failed: 2, inProgress: 1 });
    expect(new Headers(result.init?.headers).get("Cache-Control")).toBe("private, no-store");
    expect(groupBy).toHaveBeenCalledWith({ by: ["status"],
      where: { createdAt: { gte: expect.any(Date) } }, _count: { _all: true } });
  });
});
