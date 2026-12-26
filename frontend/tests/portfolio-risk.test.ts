// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildPortfolioRisk, expectedProgress } from "@/lib/portfolio-risk";
import type { Assignment, Employee, Project } from "@/lib/types";
import { riskCodes } from "./helpers/riskCard";

const WEEK = "2027-01-11";

const EMPLOYEES: Employee[] = [
  { id: 1, name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 40 },
  { id: 2, name: "Sarah Chen", role: "Backend Engineer", weekly_capacity_hours: 40 },
];

function project(overrides: Partial<Project> & { id: number }): Project {
  return {
    name: `Project ${overrides.id}`,
    budget_cents: 1_000_000,
    forecast_cost_cents: 1_000_000,
    start_date: "2027-01-04",
    deadline: "2027-01-14",
    priority: "medium",
    progress: 50,
    ...overrides,
  };
}

function assignment(overrides: Partial<Assignment> & { id: number }): Assignment {
  return { project_id: 1, employee_id: 1, week_start: WEEK, hours: 10, ...overrides };
}

function assess(projects: Project[], assignments: Assignment[] = [], asOf = "2027-01-09") {
  return buildPortfolioRisk({ asOf, projects, employees: EMPLOYEES, assignments });
}

describe("portfolio risk calculation", () => {
  it("reports no risk when budget is balanced and progress matches the plan", () => {
    const result = assess([project({ id: 1, progress: 50 })]);

    expect(result.as_of).toBe("2027-01-09");
    expect(result.week_start).toBe("2027-01-04");
    expect(result.projects[0]).toMatchObject({
      budget_variance_cents: 0,
      expected_progress: 50,
      schedule_gap: 0,
      severity: "none",
      risks: [],
    });
  });

  it("flags a budget overrun for any positive variance, including a zero budget", () => {
    const result = assess([
      project({ id: 1, budget_cents: 1_000_000, forecast_cost_cents: 1_000_001 }),
      project({ id: 2, budget_cents: 0, forecast_cost_cents: 50_000 }),
    ]);

    expect(result.projects[0].budget_variance_cents).toBe(1);
    expect(result.projects[0].risks).toEqual([
      { code: "budget_overrun", detail: "Forecast exceeds budget by 1 cents." },
    ]);
    expect(result.projects[0].severity).toBe("high");
    expect(result.projects[1].risks).toEqual([
      { code: "budget_overrun", detail: "Forecast exceeds budget by 50000 cents." },
    ]);
  });

  it("does not flag a lower forecast than budget", () => {
    const result = assess([project({ id: 1, forecast_cost_cents: 900_000 })]);

    expect(result.projects[0].budget_variance_cents).toBe(-100_000);
    expect(result.projects[0].risks).toEqual([]);
    expect(result.projects[0].severity).toBe("none");
  });

  it("floors expected progress, clamps it and handles single-day projects", () => {
    const cases: [string, string, string, number][] = [
      ["2027-01-04", "2027-01-14", "2027-01-03", 0],
      ["2027-01-04", "2027-01-14", "2027-01-04", 0],
      ["2027-01-04", "2027-01-14", "2027-01-09", 50],
      ["2027-01-04", "2027-01-14", "2027-01-11", 70],
      ["2027-01-04", "2027-01-14", "2027-01-14", 100],
      ["2027-01-04", "2027-01-14", "2027-01-20", 100],
      ["2027-02-01", "2027-02-01", "2027-01-31", 0],
      ["2027-02-01", "2027-02-01", "2027-02-01", 100],
      ["2027-02-01", "2027-02-01", "2027-03-01", 100],
    ];

    for (const [start, deadline, asOf, expected] of cases) {
      expect(expectedProgress(start, deadline, asOf), `${start}..${deadline} at ${asOf}`).toBe(
        expected,
      );
    }
  });

  it("flags schedule lag only at the ten point tolerance", () => {
    const result = assess([
      project({ id: 1, progress: 41 }),
      project({ id: 2, progress: 40 }),
    ]);

    expect(result.projects[0].schedule_gap).toBe(9);
    expect(result.projects[0].risks).toEqual([]);
    expect(result.projects[1].schedule_gap).toBe(10);
    expect(result.projects[1].risks).toEqual([
      {
        code: "schedule_lag",
        detail: "Expected progress is 50% but actual progress is 40%.",
      },
    ]);
    expect(result.projects[1].severity).toBe("medium");
  });

  it("flags overdue work after the deadline and never lags completed work", () => {
    const result = assess(
      [
        project({ id: 1, deadline: "2027-01-10", progress: 80 }),
        project({ id: 2, deadline: "2027-01-10", progress: 100 }),
      ],
      [],
      "2027-01-11",
    );

    expect(riskCodes(result.projects[0])).toEqual(["overdue"]);
    expect(result.projects[0].risks[0].detail).toContain("2027-01-10");
    expect(result.projects[0].severity).toBe("high");
    expect(result.projects[0].schedule_gap).toBe(20);
    expect(result.projects[1].risks).toEqual([]);
    expect(result.projects[1].severity).toBe("none");
  });

  it("attributes the full weekly overload to every assigned project of that employee", () => {
    const result = assess(
      [
        project({ id: 1, progress: 70 }),
        project({ id: 2, progress: 70 }),
        project({ id: 3, progress: 70 }),
      ],
      [
        assignment({ id: 1, project_id: 1, hours: 30 }),
        assignment({ id: 2, project_id: 3, employee_id: 1, hours: 25 }),
        assignment({ id: 3, project_id: 1, employee_id: 2, hours: 20 }),
      ],
      WEEK,
    );

    expect(result.projects[0].risks).toEqual([
      {
        code: "resource_overload",
        detail: "Alex Morgan is 15 hours over capacity in this week.",
      },
    ]);
    expect(result.projects[0].severity).toBe("medium");
    expect(result.projects[1].risks).toEqual([]);
    expect(result.projects[2].risks).toEqual([
      {
        code: "resource_overload",
        detail: "Alex Morgan is 15 hours over capacity in this week.",
      },
    ]);
  });

  it("orders overload flags by employee ID", () => {
    const result = assess(
      [project({ id: 1, progress: 70 })],
      [
        assignment({ id: 1, project_id: 1, employee_id: 2, hours: 45 }),
        assignment({ id: 2, project_id: 1, employee_id: 1, hours: 50 }),
      ],
      WEEK,
    );

    expect(result.projects[0].risks.map((risk) => risk.detail)).toEqual([
      "Alex Morgan is 10 hours over capacity in this week.",
      "Sarah Chen is 5 hours over capacity in this week.",
    ]);
  });

  it("uses the Monday of the reference date for staffing calculations", () => {
    const assignments = [
      assignment({ id: 1, project_id: 1, hours: 45, week_start: "2027-01-11" }),
      assignment({ id: 2, project_id: 3, hours: 45, week_start: "2027-01-18" }),
    ];

    const midWeek = assess(
      [
        project({ id: 1, start_date: "2027-01-04", deadline: "2027-03-04", progress: 15 }),
        project({ id: 3, start_date: "2027-01-04", deadline: "2027-03-04", progress: 15 }),
      ],
      assignments,
      "2027-01-13",
    );
    expect(midWeek.week_start).toBe("2027-01-11");
    expect(riskCodes(midWeek.projects[0])).toEqual(["resource_overload"]);
    expect(midWeek.projects[1].risks).toEqual([]);

    const nextWeek = assess(
      [
        project({ id: 1, start_date: "2027-01-04", deadline: "2027-03-04", progress: 23 }),
        project({ id: 3, start_date: "2027-01-04", deadline: "2027-03-04", progress: 23 }),
      ],
      assignments,
      "2027-01-18",
    );
    expect(nextWeek.week_start).toBe("2027-01-18");
    expect(nextWeek.projects[0].risks).toEqual([]);
    expect(riskCodes(nextWeek.projects[1])).toEqual(["resource_overload"]);
  });

  it("orders projects by ID and includes projects without flags", () => {
    const result = assess([
      project({ id: 3 }),
      project({ id: 1, budget_cents: 1_000, forecast_cost_cents: 2_000 }),
      project({ id: 2 }),
    ]);

    expect(result.projects.map((entry) => entry.id)).toEqual([1, 2, 3]);
    expect(result.projects[1]).toMatchObject({ severity: "none", risks: [] });
  });

  it("orders flags as budget, schedule, then overload and marks overruns high", () => {
    const result = assess(
      [
        project({
          id: 1,
          budget_cents: 100,
          forecast_cost_cents: 200,
          progress: 20,
        }),
      ],
      [assignment({ id: 1, project_id: 1, hours: 50 })],
      WEEK,
    );

    expect(riskCodes(result.projects[0])).toEqual([
      "budget_overrun",
      "schedule_lag",
      "resource_overload",
    ]);
    expect(result.projects[0].severity).toBe("high");
  });
});
