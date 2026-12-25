// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { createApiRepository } from "@/lib/api";
import { ApiError } from "@/lib/repository";
import type { Project } from "@/lib/types";
import {
  reserveClosedPort,
  sendJson,
  sendText,
  startTestApiServer,
  type TestApiServer,
} from "./helpers/testServer";

const PROJECT: Project = {
  id: 1,
  name: "Customer Portal",
  budget_cents: 4_500_000,
  forecast_cost_cents: 4_200_000,
  start_date: "2026-12-14",
  deadline: "2027-01-22",
  priority: "high",
  progress: 65,
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("createApiRepository", () => {
  it("lists projects from GET /projects", async () => {
    server = await startTestApiServer((_request, response) => sendJson(response, 200, [PROJECT]));
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.listProjects()).resolves.toEqual([PROJECT]);
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0].method).toBe("GET");
    expect(server.requests[0].url).toBe("/projects");
    expect(server.requests[0].headers.accept).toBe("application/json");
  });

  it("normalizes a trailing slash in the base URL", async () => {
    server = await startTestApiServer((_request, response) => sendJson(response, 200, []));
    const repository = createApiRepository({ baseUrl: `${server.baseUrl}/` });

    await expect(repository.listProjects()).resolves.toEqual([]);
    expect(server.requests[0].url).toBe("/projects");
  });

  it("creates a project with the JSON payload the contract requires", async () => {
    server = await startTestApiServer((request, response) =>
      sendJson(response, 201, { ...(request.body as object), id: 6 }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });
    const input = {
      name: "Data Platform",
      budget_cents: 1_000_000,
      forecast_cost_cents: 900_000,
      start_date: "2027-02-01",
      deadline: "2027-03-01",
      priority: "low" as const,
      progress: 0,
    };

    await expect(repository.createProject(input)).resolves.toEqual({ ...input, id: 6 });
    expect(server.requests[0].method).toBe("POST");
    expect(server.requests[0].url).toBe("/projects");
    expect(server.requests[0].body).toEqual(input);
    expect(server.requests[0].headers["content-type"]).toBe("application/json");
  });

  it("patches a project and an employee", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.method === "PATCH" && request.url === "/projects/1") {
        return sendJson(response, 200, { ...PROJECT, ...(request.body as object) });
      }
      if (request.method === "PATCH" && request.url === "/employees/2") {
        return sendJson(response, 200, {
          id: 2,
          name: "Sarah Chen",
          role: "Staff Engineer",
          weekly_capacity_hours: 32,
        });
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.updateProject(1, { progress: 70 })).resolves.toMatchObject({
      progress: 70,
    });
    await expect(repository.updateEmployee(2, { role: "Staff Engineer" })).resolves.toMatchObject({
      role: "Staff Engineer",
    });
    expect(server.requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      "PATCH /projects/1",
      "PATCH /employees/2",
    ]);
    expect(server.requests[0].body).toEqual({ progress: 70 });
  });

  it("maps a 422 FastAPI detail to field errors", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 422, {
        detail: [
          {
            type: "value_error",
            loc: ["body", "budget_cents"],
            msg: "Input should be greater than or equal to 0",
          },
          { type: "value_error", loc: ["body", "deadline"], msg: "Deadline is before start date" },
        ],
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = await repository.createProject(PROJECT).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.fieldErrors).toEqual({
      budget_cents: "Input should be greater than or equal to 0",
      deadline: "Deadline is before start date",
    });
    expect(apiError.message).toMatch(/rejected the request/i);
  });

  it("reports missing records with status 404", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 404, { detail: "Project 99 not found" }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = (await repository.getProject(99).catch((caught: unknown) => caught)) as ApiError;
    expect(error.status).toBe(404);
    expect(error.message).toContain("Project 99 not found");
  });

  it("reports server failures with the status code", async () => {
    server = await startTestApiServer((_request, response) => sendText(response, 500, "boom"));
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = (await repository.listEmployees().catch((caught: unknown) => caught)) as ApiError;
    expect(error.status).toBe(500);
    expect(error.message).toMatch(/status 500/);
  });

  it("reports unreadable success responses", async () => {
    server = await startTestApiServer((_request, response) => sendText(response, 200, "not json"));
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.listProjects()).rejects.toThrow(/unreadable response/);
  });

  it("gives up when the API does not respond in time", async () => {
    server = await startTestApiServer((_request, response) => {
      setTimeout(() => sendJson(response, 200, []), 500);
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl, timeoutMs: 50 });

    const error = (await repository.listProjects().catch((caught: unknown) => caught)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toMatch(/did not respond within 0\.05 seconds/);
  });

  it("explains how to recover when the API cannot be reached", async () => {
    const baseUrl = await reserveClosedPort();
    const repository = createApiRepository({ baseUrl });

    const error = (await repository.listProjects().catch((caught: unknown) => caught)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBeUndefined();
    expect(error.message).toContain(`Cannot reach the API at ${baseUrl}`);
    expect(error.message).toContain("NEXT_PUBLIC_API_BASE_URL");
  });
});
