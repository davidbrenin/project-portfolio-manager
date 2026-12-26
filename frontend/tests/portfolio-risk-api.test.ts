// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { createApiRepository } from "@/lib/api";
import { ApiError } from "@/lib/repository";
import type { PortfolioRisk } from "@/lib/types";
import {
  reserveClosedPort,
  sendJson,
  startTestApiServer,
  type TestApiServer,
} from "./helpers/testServer";

const PAYLOAD: PortfolioRisk = {
  as_of: "2027-01-11",
  week_start: "2027-01-11",
  projects: [
    {
      id: 3,
      name: "Mobile Platform",
      priority: "high",
      budget_cents: 6_000_000,
      forecast_cost_cents: 6_800_000,
      budget_variance_cents: 800_000,
      start_date: "2027-01-04",
      deadline: "2027-03-12",
      progress: 30,
      expected_progress: 10,
      schedule_gap: -20,
      severity: "high",
      risks: [{ code: "budget_overrun", detail: "Forecast exceeds budget by 800000 cents." }],
    },
  ],
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("portfolio risk API client", () => {
  it("requests the portfolio risk for the reference date", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.url === "/portfolio-risk?as_of=2027-01-11") {
        return sendJson(response, 200, PAYLOAD);
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.getPortfolioRisk("2027-01-11")).resolves.toEqual(PAYLOAD);
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]).toMatchObject({
      method: "GET",
      url: "/portfolio-risk?as_of=2027-01-11",
    });
  });

  it("maps a 422 response onto the as_of field", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 422, {
        detail: [{ loc: ["query", "as_of"], msg: "Input should be a valid date" }],
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = await repository.getPortfolioRisk("not-a-date").catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, fieldErrors: { as_of: "Input should be a valid date" } });
  });

  it("reports server failures with the status and detail", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 500, { detail: "Risk service unavailable" }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = await repository.getPortfolioRisk("2027-01-11").catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("status 500");
    expect((error as ApiError).message).toContain("Risk service unavailable");
  });

  it("reports an unreachable backend", async () => {
    const baseUrl = await reserveClosedPort();
    const repository = createApiRepository({ baseUrl });

    const error = await repository.getPortfolioRisk("2027-01-11").catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Cannot reach the API");
  });
});
