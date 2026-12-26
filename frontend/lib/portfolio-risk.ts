/**
 * Deterministic portfolio risk calculation for fixture mode.
 * Mirrors docs/API_CONTRACT_M3.md; the live API is the source of truth in api mode.
 */
import { mondayOf } from "@/lib/dates";
import { buildWeeklyLoad } from "@/lib/resource-load";
import type {
  Assignment,
  Employee,
  PortfolioRisk,
  Project,
  ProjectRisk,
  RiskFlag,
  RiskSeverity,
} from "@/lib/types";

const DAY_MS = 86_400_000;

export interface PortfolioRiskInput {
  asOf: string;
  projects: Project[];
  employees: Employee[];
  assignments: Assignment[];
}

function daysBetween(startIso: string, endIso: string): number | null {
  const start = Date.parse(`${startIso}T00:00:00Z`);
  const end = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / DAY_MS);
}

export function expectedProgress(startDate: string, deadline: string, asOf: string): number {
  const total = daysBetween(startDate, deadline);
  const elapsed = daysBetween(startDate, asOf);
  if (total === null || elapsed === null) return 0;
  if (total <= 0) return elapsed < 0 ? 0 : 100;
  return Math.min(100, Math.max(0, Math.floor((100 * elapsed) / total)));
}

function severityOf(risks: readonly RiskFlag[]): RiskSeverity {
  if (risks.some((risk) => risk.code === "budget_overrun" || risk.code === "overdue")) {
    return "high";
  }
  return risks.length > 0 ? "medium" : "none";
}

function hourLabel(hours: number): string {
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

interface OverloadedEmployee {
  employeeId: number;
  name: string;
  overloadHours: number;
}

function overloadsByProject({
  weekStart,
  projects,
  employees,
  assignments,
}: {
  weekStart: string;
  projects: Project[];
  employees: Employee[];
  assignments: Assignment[];
}): Map<number, OverloadedEmployee[]> {
  const load = buildWeeklyLoad({ weekStart, employees, projects, assignments });
  const overloads = new Map<number, OverloadedEmployee[]>();

  for (const employee of load.employees) {
    if (employee.overload_hours <= 0) continue;
    for (const assignment of employee.assignments) {
      const entries = overloads.get(assignment.project_id) ?? [];
      entries.push({
        employeeId: employee.employee_id,
        name: employee.name,
        overloadHours: employee.overload_hours,
      });
      overloads.set(assignment.project_id, entries);
    }
  }

  for (const entries of overloads.values()) {
    entries.sort((left, right) => left.employeeId - right.employeeId);
  }
  return overloads;
}

export function buildPortfolioRisk({
  asOf,
  projects,
  employees,
  assignments,
}: PortfolioRiskInput): PortfolioRisk {
  const weekStart = mondayOf(asOf);
  const overloads = overloadsByProject({ weekStart, projects, employees, assignments });

  const projectRisks: ProjectRisk[] = [...projects]
    .sort((left, right) => left.id - right.id)
    .map((project) => {
      const budgetVariance = project.forecast_cost_cents - project.budget_cents;
      const expected = expectedProgress(project.start_date, project.deadline, asOf);
      const gap = expected - project.progress;
      const risks: RiskFlag[] = [];

      if (budgetVariance > 0) {
        risks.push({
          code: "budget_overrun",
          detail: `Forecast exceeds budget by ${budgetVariance} cents.`,
        });
      }

      if (asOf > project.deadline && project.progress < 100) {
        risks.push({
          code: "overdue",
          detail: `The deadline was ${project.deadline} and progress is ${project.progress}%.`,
        });
      } else if (gap >= 10 && project.progress < 100) {
        risks.push({
          code: "schedule_lag",
          detail: `Expected progress is ${expected}% but actual progress is ${project.progress}%.`,
        });
      }

      for (const employee of overloads.get(project.id) ?? []) {
        risks.push({
          code: "resource_overload",
          detail: `${employee.name} is ${hourLabel(employee.overloadHours)} over capacity in this week.`,
        });
      }

      return {
        id: project.id,
        name: project.name,
        priority: project.priority,
        budget_cents: project.budget_cents,
        forecast_cost_cents: project.forecast_cost_cents,
        budget_variance_cents: budgetVariance,
        start_date: project.start_date,
        deadline: project.deadline,
        progress: project.progress,
        expected_progress: expected,
        schedule_gap: gap,
        severity: severityOf(risks),
        risks,
      };
    });

  return { as_of: asOf, week_start: weekStart, projects: projectRisks };
}
