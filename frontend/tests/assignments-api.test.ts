// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { createApiRepository } from "@/lib/api";
import { ApiError } from "@/lib/repository";
import type { Assignment, WeeklyLoad } from "@/lib/types";
import {
  sendJson,
  startTestApiServer,
  type TestApiServer,
} from "./helpers/testServer";

const ASSIGNMENT: Assignment = {
  id: 2,
  project_id: 3,
  employee_id: 1,
  week_start: "2027-01-11",
  hours: 25,
};

const LOAD: WeeklyLoad = {
  week_start: "2027-01-11",
  employees: [
    {
      employee_id: 1,
      name: "Alex Morgan",
      role: "Designer",
      capacity_hours: 40,
      assigned_hours: 25,
      overload_hours: 0,
      available_hours: 15,
      assignments: [
        { assignment_id: 2, project_id: 3, project_name: "Mobile Platform", hours: 25 },
      ],
    },
  ],
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("assignment API client", () => {
  it("requests assignments and the weekly load for the selected week", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.url === "/assignments?week_start=2027-01-11") {
        return sendJson(response, 200, [ASSIGNMENT]);
      }
      if (request.url === "/resource-load?week_start=2027-01-11") {
        return sendJson(response, 200, LOAD);
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.listAssignments("2027-01-11")).resolves.toEqual([ASSIGNMENT]);
    await expect(repository.getWeeklyLoad("2027-01-11")).resolves.toEqual(LOAD);
    expect(server.requests.map((request) => request.url)).toEqual([
      "/assignments?week_start=2027-01-11",
      "/resource-load?week_start=2027-01-11",
    ]);
    expect(server.requests.every((request) => request.method === "GET")).toBe(true);
  });

  it("encodes the week query parameter", async () => {
    server = await startTestApiServer((_request, response) => sendJson(response, 200, []));
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await repository.getWeeklyLoad("2027 01 11");
    expect(server.requests[0].url).toBe("/resource-load?week_start=2027%2001%2011");
  });

  it("creates and patches assignments with the contract payload", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.method === "POST" && request.url === "/assignments") {
        return sendJson(response, 201, { ...(request.body as object), id: 8 });
      }
      if (request.method === "PATCH" && request.url === "/assignments/2") {
        return sendJson(response, 200, { ...ASSIGNMENT, ...(request.body as object) });
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const input = {
      project_id: 3,
      employee_id: 1,
      week_start: "2027-01-11",
      hours: 10,
    };
    await expect(repository.createAssignment(input)).resolves.toEqual({ ...input, id: 8 });
    await expect(repository.updateAssignment(2, { hours: 10 })).resolves.toMatchObject({
      hours: 10,
    });

    expect(server.requests[0]).toMatchObject({ method: "POST", url: "/assignments", body: input });
    expect(server.requests[1]).toMatchObject({
      method: "PATCH",
      url: "/assignments/2",
      body: { hours: 10 },
    });
  });

  it("deletes assignments and accepts the empty 204 response", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.method === "DELETE" && request.url === "/assignments/2") {
        response.writeHead(204);
        response.end();
        return;
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    await expect(repository.deleteAssignment(2)).resolves.toBeUndefined();
    expect(server.requests[0]).toMatchObject({ method: "DELETE", url: "/assignments/2" });
  });

  it("surfaces duplicate combinations with status 409", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 409, {
        detail: "Assignment already exists for this employee, project and week.",
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = (await repository
      .createAssignment({
        project_id: 1,
        employee_id: 1,
        week_start: "2027-01-11",
        hours: 5,
      })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe("Assignment already exists for this employee, project and week.");
  });

  it("falls back to a duplicate message when the 409 body has no detail", async () => {
    server = await startTestApiServer((_request, response) => sendJson(response, 409, {}));
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = (await repository
      .updateAssignment(2, { hours: 5 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(error.status).toBe(409);
    expect(error.message).toMatch(/already exists/);
  });

  it("maps assignment 422 details onto contract field names", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 422, {
        detail: [
          { loc: ["body", "hours"], msg: "Input should be between 1 and 168" },
          { loc: ["body", "week_start"], msg: "Week start must be a Monday" },
        ],
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });

    const error = (await repository
      .createAssignment({
        project_id: 1,
        employee_id: 1,
        week_start: "2027-01-12",
        hours: 0,
      })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({
      hours: "Input should be between 1 and 168",
      week_start: "Week start must be a Monday",
    });
  });
});
