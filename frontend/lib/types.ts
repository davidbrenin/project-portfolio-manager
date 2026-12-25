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
