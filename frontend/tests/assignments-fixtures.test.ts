import { describe, expect, it } from "vitest";
import { createFixtureRepository } from "@/lib/fixtures";
import { ApiError } from "@/lib/repository";

function makeRepository() {
  return createFixtureRepository({ latencyMs: 0 });
}

const SEED_WEEK = "2027-01-11";

describe("fixture assignments", () => {
  it("lists the seven seed assignments for the seed week in ID order", async () => {
    const repository = makeRepository();

    const assignments = await repository.listAssignments(SEED_WEEK);
    expect(assignments).toHaveLength(7);
    expect(assignments.map((assignment) => assignment.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(assignments[0]).toEqual({
      id: 1,
      project_id: 1,
      employee_id: 1,
      week_start: SEED_WEEK,
      hours: 30,
    });
    await expect(repository.listAssignments("2027-01-18")).resolves.toEqual([]);
  });

  it("computes the seeded weekly load including employees with no assignments", async () => {
    const repository = makeRepository();
    const load = await repository.getWeeklyLoad(SEED_WEEK);

    expect(load.week_start).toBe(SEED_WEEK);
    expect(load.employees.map((employee) => employee.employee_id)).toEqual([1, 2, 3, 4, 5]);

    const alex = load.employees[0];
    expect(alex).toMatchObject({
      name: "Alex Morgan",
      role: "Designer",
      capacity_hours: 40,
      assigned_hours: 55,
      overload_hours: 15,
      available_hours: 0,
    });
    expect(alex.assignments).toEqual([
      { assignment_id: 1, project_id: 1, project_name: "Customer Portal", hours: 30 },
      { assignment_id: 2, project_id: 3, project_name: "Mobile Platform", hours: 25 },
    ]);

    expect(load.employees[1]).toMatchObject({
      name: "Sarah Chen",
      assigned_hours: 40,
      overload_hours: 0,
      available_hours: 0,
    });

    const emptyWeek = await repository.getWeeklyLoad("2027-01-18");
    expect(emptyWeek.employees.every((employee) => employee.assigned_hours === 0)).toBe(true);
    expect(emptyWeek.employees.every((employee) => employee.assignments.length === 0)).toBe(true);
  });

  it("creates, edits and deletes assignments and reflects them in the load", async () => {
    const repository = makeRepository();

    const created = await repository.createAssignment({
      project_id: 2,
      employee_id: 1,
      week_start: "2027-01-18",
      hours: 10,
    });
    expect(created.id).toBe(8);

    const createdLoad = await repository.getWeeklyLoad("2027-01-18");
    expect(createdLoad.employees[0]).toMatchObject({
      assigned_hours: 10,
      overload_hours: 0,
      available_hours: 30,
    });

    await repository.updateAssignment(created.id, { hours: 45 });
    const updatedLoad = await repository.getWeeklyLoad("2027-01-18");
    expect(updatedLoad.employees[0]).toMatchObject({
      assigned_hours: 45,
      overload_hours: 5,
      available_hours: 0,
    });

    await repository.deleteAssignment(created.id);
    await expect(repository.listAssignments("2027-01-18")).resolves.toEqual([]);
    const afterDelete = await repository.getWeeklyLoad("2027-01-18");
    expect(afterDelete.employees[0].assigned_hours).toBe(0);
  });

  it("supports the demonstration edit from 25 hours to 10 hours", async () => {
    const repository = makeRepository();
    await repository.updateAssignment(2, { hours: 10 });

    const load = await repository.getWeeklyLoad(SEED_WEEK);
    expect(load.employees[0]).toMatchObject({
      assigned_hours: 40,
      overload_hours: 0,
      available_hours: 0,
    });
  });

  it("rejects duplicate employee, project and week combinations with 409", async () => {
    const repository = makeRepository();

    const createError = (await repository
      .createAssignment({ project_id: 1, employee_id: 1, week_start: SEED_WEEK, hours: 5 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(createError.status).toBe(409);
    expect(createError.message).toMatch(/already exists/);

    await repository.createAssignment({
      project_id: 2,
      employee_id: 1,
      week_start: "2027-01-18",
      hours: 5,
    });
    const patchError = (await repository
      .updateAssignment(8, { project_id: 1, week_start: SEED_WEEK })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(patchError.status).toBe(409);
  });

  it("rejects missing references with 404", async () => {
    const repository = makeRepository();

    const employeeError = (await repository
      .createAssignment({ project_id: 1, employee_id: 99, week_start: SEED_WEEK, hours: 5 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(employeeError.status).toBe(404);

    const projectError = (await repository
      .createAssignment({ project_id: 99, employee_id: 1, week_start: SEED_WEEK, hours: 5 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(projectError.status).toBe(404);

    await expect(repository.updateAssignment(99, { hours: 1 })).rejects.toMatchObject({
      status: 404,
    });
    await expect(repository.deleteAssignment(99)).rejects.toMatchObject({ status: 404 });
  });

  it("rejects invalid hours and non-Monday weeks", async () => {
    const repository = makeRepository();

    const hoursError = (await repository
      .createAssignment({ project_id: 1, employee_id: 1, week_start: "2027-01-18", hours: 0 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(hoursError.status).toBe(422);
    expect(hoursError.fieldErrors.hours).toMatch(/1 to 168/);

    const weekError = (await repository
      .createAssignment({ project_id: 1, employee_id: 1, week_start: "2027-01-13", hours: 8 })
      .catch((caught: unknown) => caught)) as ApiError;
    expect(weekError.status).toBe(422);
    expect(weekError.fieldErrors.week_start).toBe("Week start must be a Monday.");

    await expect(repository.getWeeklyLoad("2027-01-13")).rejects.toMatchObject({ status: 422 });
    await expect(repository.listAssignments("2027-01-13")).rejects.toMatchObject({ status: 422 });
  });

  it("keeps assignments for the same employee and project in different weeks", async () => {
    const repository = makeRepository();

    await expect(
      repository.createAssignment({
        project_id: 1,
        employee_id: 1,
        week_start: "2027-01-18",
        hours: 5,
      }),
    ).resolves.toMatchObject({ id: 8, week_start: "2027-01-18" });
  });
});
