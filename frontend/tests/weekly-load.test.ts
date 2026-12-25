import { describe, expect, it } from "vitest";
import { buildWeeklyLoad } from "@/lib/resource-load";
import type { Assignment, Employee, Project } from "@/lib/types";

const EMPLOYEES: Employee[] = [
  { id: 2, name: "Sarah Chen", role: "Backend Engineer", weekly_capacity_hours: 40 },
  { id: 1, name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 40 },
];

const PROJECTS: Project[] = [
  {
    id: 1,
    name: "Customer Portal",
    budget_cents: 4_500_000,
    forecast_cost_cents: 4_200_000,
    start_date: "2026-12-14",
    deadline: "2027-01-22",
    priority: "high",
    progress: 65,
  },
  {
    id: 3,
    name: "Mobile Platform",
    budget_cents: 6_000_000,
    forecast_cost_cents: 6_800_000,
    start_date: "2027-01-04",
    deadline: "2027-03-12",
    priority: "high",
    progress: 30,
  },
];

const ASSIGNMENTS: Assignment[] = [
  { id: 2, project_id: 3, employee_id: 1, week_start: "2027-01-11", hours: 25 },
  { id: 1, project_id: 1, employee_id: 1, week_start: "2027-01-11", hours: 30 },
  { id: 3, project_id: 1, employee_id: 1, week_start: "2027-01-18", hours: 8 },
];

describe("buildWeeklyLoad", () => {
  it("orders employees by ID and sums only the requested week", () => {
    const load = buildWeeklyLoad({
      weekStart: "2027-01-11",
      employees: EMPLOYEES,
      projects: PROJECTS,
      assignments: ASSIGNMENTS,
    });

    expect(load.week_start).toBe("2027-01-11");
    expect(load.employees.map((employee) => employee.employee_id)).toEqual([1, 2]);

    const alex = load.employees[0];
    expect(alex).toMatchObject({
      name: "Alex Morgan",
      capacity_hours: 40,
      assigned_hours: 55,
      overload_hours: 15,
      available_hours: 0,
    });
    expect(alex.assignments).toEqual([
      { assignment_id: 1, project_id: 1, project_name: "Customer Portal", hours: 30 },
      { assignment_id: 2, project_id: 3, project_name: "Mobile Platform", hours: 25 },
    ]);
  });

  it("returns zero load and an empty breakdown for unassigned employees", () => {
    const load = buildWeeklyLoad({
      weekStart: "2027-01-18",
      employees: EMPLOYEES,
      projects: PROJECTS,
      assignments: ASSIGNMENTS,
    });

    const alex = load.employees[0];
    expect(alex.assigned_hours).toBe(8);
    expect(alex.available_hours).toBe(32);

    const sarah = load.employees[1];
    expect(sarah).toMatchObject({
      assigned_hours: 0,
      overload_hours: 0,
      available_hours: 40,
      assignments: [],
    });
  });

  it("reports exactly-at-capacity employees with no overload and no availability", () => {
    const load = buildWeeklyLoad({
      weekStart: "2027-01-11",
      employees: [EMPLOYEES[1]],
      projects: PROJECTS,
      assignments: [{ id: 9, project_id: 3, employee_id: 1, week_start: "2027-01-11", hours: 40 }],
    });

    expect(load.employees[0]).toMatchObject({
      assigned_hours: 40,
      overload_hours: 0,
      available_hours: 0,
    });
  });
});
