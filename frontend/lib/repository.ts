import type {
  Assignment,
  AssignmentInput,
  AssignmentPatch,
  Employee,
  EmployeeInput,
  EmployeePatch,
  FieldErrors,
  Project,
  ProjectInput,
  PortfolioRisk,
  ProjectPatch,
  WeeklyLoad,
} from "@/lib/types";

export type DataSourceKind = "api" | "fixtures";

export interface PortfolioRepository {
  readonly source: DataSourceKind;
  listProjects(): Promise<Project[]>;
  getProject(id: number): Promise<Project>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: number, patch: ProjectPatch): Promise<Project>;
  listEmployees(): Promise<Employee[]>;
  getEmployee(id: number): Promise<Employee>;
  createEmployee(input: EmployeeInput): Promise<Employee>;
  updateEmployee(id: number, patch: EmployeePatch): Promise<Employee>;
  listAssignments(weekStart: string): Promise<Assignment[]>;
  createAssignment(input: AssignmentInput): Promise<Assignment>;
  updateAssignment(id: number, patch: AssignmentPatch): Promise<Assignment>;
  deleteAssignment(id: number): Promise<void>;
  getWeeklyLoad(weekStart: string): Promise<WeeklyLoad>;
  getPortfolioRisk(asOf: string): Promise<PortfolioRisk>;
}

export interface ApiErrorOptions {
  status?: number;
  fieldErrors?: FieldErrors;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly status?: number;
  readonly fieldErrors: FieldErrors;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.status = options.status;
    this.fieldErrors = options.fieldErrors ?? {};
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
