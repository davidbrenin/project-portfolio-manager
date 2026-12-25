import { describe, expect, it } from "vitest";
import {
  DEFAULT_API_BASE_URL,
  DEFAULT_DATA_SOURCE,
  resolveApiBaseUrl,
  resolveDataSourceKind,
} from "@/lib/data-source";

describe("data source configuration", () => {
  it("selects the API unless fixtures are explicitly requested", () => {
    expect(resolveDataSourceKind(undefined)).toBe(DEFAULT_DATA_SOURCE);
    expect(resolveDataSourceKind("")).toBe("api");
    expect(resolveDataSourceKind("api")).toBe("api");
    expect(resolveDataSourceKind(" Fixtures ")).toBe("fixtures");
    expect(resolveDataSourceKind("unexpected")).toBe("api");
  });

  it("falls back to the documented local API base URL", () => {
    expect(resolveApiBaseUrl(undefined)).toBe(DEFAULT_API_BASE_URL);
    expect(DEFAULT_API_BASE_URL).toBe("http://127.0.0.1:8000");
    expect(resolveApiBaseUrl("  ")).toBe(DEFAULT_API_BASE_URL);
    expect(resolveApiBaseUrl(" http://localhost:9000/ ")).toBe("http://localhost:9000");
  });
});
