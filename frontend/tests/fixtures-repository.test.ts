import { describe, expect, it } from "vitest";
import { createFixtureRepository } from "@/lib/fixtures";
import { ApiError } from "@/lib/repository";

function makeRepository() {
  return createFixtureRepository({ latencyMs: 0 });
}

describe("fixture repository", () => {
  it("exposes the five fictional seed projects and employees", async () => {
    const repository = makeRepository();
    const projects = await repository.listProjects();
    const employees = await repository.listEmployees();

    expect(projects).toHaveLength(5);
    expect(projects.map((project) => project.id)).toEqual([1, 2, 3, 4, 5]);
    expect(projects[0].name).toBe("Customer Portal");
    expect(employees).toHaveLength(5);
    expect(employees[0]).toMatchObject({ name: "Alex Morgan", role: "Designer" });
  });

  it("keeps created and edited projects in memory", async () => {
    const repository = makeRepository();
    const created = await repository.createProject({
      name: "Data Platform",
      budget_cents: 1_000_000,
      forecast_cost_cents: 900_000,
      start_date: "2027-02-01",
      deadline: "2027-03-01",
      priority: "low",
      progress: 0,
    });
    expect(created.id).toBe(6);

    await repository.updateProject(6, { progress: 25 });
    const projects = await repository.listProjects();
    expect(projects).toHaveLength(6);
    expect(projects.find((project) => project.id === 6)?.progress).toBe(25);
  });

  it("keeps created and edited employees in memory", async () => {
    const repository = makeRepository();
    const created = await repository.createEmployee({
      name: "Priya Nair",
      role: "QA Engineer",
      weekly_capacity_hours: 32,
    });
    expect(created.id).toBe(6);

    await repository.updateEmployee(6, { weekly_capacity_hours: 24 });
    await expect(repository.getEmployee(6)).resolves.toMatchObject({
      name: "Priya Nair",
      weekly_capacity_hours: 24,
    });
  });

  it("returns 404 for unknown records", async () => {
    const repository = makeRepository();
    const error = (await repository.getProject(99).catch((caught: unknown) => caught)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
  });

  it("rejects payloads that break the contract", async () => {
    const repository = makeRepository();
    const error = (await repository
      .createEmployee({ name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 0 })
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error.status).toBe(422);
    expect(error.fieldErrors.weekly_capacity_hours).toMatch(/1 to 168/);
  });
});
