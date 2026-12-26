export type Priority = "high" | "medium" | "low";

export interface Project {
  id: number;
  name: string;
  budget_cents: number;
  forecast_cost_cents: number;
  start_date: string;
  deadline: string;
  priority: Priority;
  progress: number;
}

export type ProjectInput = Omit<Project, "id">;
export type ProjectPatch = Partial<ProjectInput>;

export interface Employee {
  id: number;
  name: string;
  role: string;
  weekly_capacity_hours: number;
}

export type EmployeeInput = Omit<Employee, "id">;
export type EmployeePatch = Partial<EmployeeInput>;

export type FieldErrors = Record<string, string>;

export const PRIORITIES: readonly Priority[] = ["high", "medium", "low"];

export function isPriority(value: unknown): value is Priority {
  return value === "high" || value === "medium" || value === "low";
}

export interface Assignment {
  id: number;
  project_id: number;
  employee_id: number;
  week_start: string;
  hours: number;
}

export type AssignmentInput = Omit<Assignment, "id">;
export type AssignmentPatch = Partial<AssignmentInput>;

export interface AssignmentBreakdown {
  assignment_id: number;
  project_id: number;
  project_name: string;
  hours: number;
}

export interface EmployeeWeekLoad {
  employee_id: number;
  name: string;
  role: string;
  capacity_hours: number;
  assigned_hours: number;
  overload_hours: number;
  available_hours: number;
  assignments: AssignmentBreakdown[];
}

export interface WeeklyLoad {
  week_start: string;
  employees: EmployeeWeekLoad[];
}

export type RiskSeverity = "high" | "medium" | "none";

export type RiskCode = "budget_overrun" | "overdue" | "schedule_lag" | "resource_overload";

export interface RiskFlag {
  code: RiskCode;
  detail: string;
}

export interface ProjectRisk {
  id: number;
  name: string;
  priority: Priority;
  budget_cents: number;
  forecast_cost_cents: number;
  budget_variance_cents: number;
  start_date: string;
  deadline: string;
  progress: number;
  expected_progress: number;
  schedule_gap: number;
  severity: RiskSeverity;
  risks: RiskFlag[];
}

export interface PortfolioRisk {
  as_of: string;
  week_start: string;
  projects: ProjectRisk[];
}
