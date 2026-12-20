import { afterEach, describe, expect, it, vi } from "vitest";
import { loader } from "./sample-audit";

afterEach(() => vi.unstubAllEnvs());

describe("sample audit", () => {
  it("is not available without explicit enablement", () => {
    vi.stubEnv("ADSHIELD_SAMPLE_PREVIEW", undefined);
    expect(() => loader()).toThrow(expect.objectContaining({ init: expect.objectContaining({ status: 404 }) }));
  });

  it("runs the existing deterministic checks on three fixed examples without network", () => {
    vi.stubEnv("ADSHIELD_SAMPLE_PREVIEW", "true");
    const fetch = vi.spyOn(globalThis, "fetch");
    try {
      const result = loader();
      expect(result.init?.headers).toEqual({ "Cache-Control": "no-store" });
      const [health, green, clean] = result.data.products;
      expect(health.issues).toContainEqual(expect.objectContaining({ category:"health_claim", evidence:health.copy, source:"RULE" }));
      expect(green.issues).toContainEqual(expect.objectContaining({ category:"environmental_claim", evidence:"eco-friendly", source:"RULE" }));
      expect(clean.issues).toEqual([]);
      expect(fetch).not.toHaveBeenCalled();
    } finally { fetch.mockRestore(); }
  });
});
