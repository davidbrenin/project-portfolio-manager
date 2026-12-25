import { isMonday } from "@/lib/dates";
import {
  isPriority,
  type AssignmentInput,
  type EmployeeInput,
  type FieldErrors,
  type ProjectInput,
} from "@/lib/types";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const INTEGER_PATTERN = /^\d+$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

/** Parses a decimal USD amount into integer cents. Returns null for invalid input. */
export function parseDollarsToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!MONEY_PATTERN.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function centsToDollarsInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!INTEGER_PATTERN.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export interface ProjectDraft {
  name: string;
  budget: string;
  forecast: string;
  startDate: string;
  deadline: string;
  priority: string;
  progress: string;
}

export interface EmployeeDraft {
  name: string;
  role: string;
  weeklyCapacityHours: string;
}

const PROJECT_FIELD_TO_DRAFT: Record<string, keyof ProjectDraft> = {
  name: "name",
  budget_cents: "budget",
  forecast_cost_cents: "forecast",
  start_date: "startDate",
  deadline: "deadline",
  priority: "priority",
  progress: "progress",
};

const EMPLOYEE_FIELD_TO_DRAFT: Record<string, keyof EmployeeDraft> = {
  name: "name",
  role: "role",
  weekly_capacity_hours: "weeklyCapacityHours",
};

export function projectToDraft(project: ProjectInput): ProjectDraft {
  return {
    name: project.name,
    budget: centsToDollarsInput(project.budget_cents),
    forecast: centsToDollarsInput(project.forecast_cost_cents),
    startDate: project.start_date,
    deadline: project.deadline,
    priority: project.priority,
    progress: String(project.progress),
  };
}

export function employeeToDraft(employee: EmployeeInput): EmployeeDraft {
  return {
    name: employee.name,
    role: employee.role,
    weeklyCapacityHours: String(employee.weekly_capacity_hours),
  };
}

/**
 * Validates the API payload shape. Returns messages keyed by API field name so
 * that backend errors and local validation share one representation.
 */
export function validateProjectInput(input: ProjectInput): FieldErrors {
  const errors: FieldErrors = {};
  if (typeof input.name !== "string" || input.name.trim().length === 0) {
    errors.name = "Name must contain at least one non-whitespace character.";
  }
  if (!Number.isInteger(input.budget_cents) || input.budget_cents < 0) {
    errors.budget_cents = "Budget must be 0 or more.";
  }
  if (!Number.isInteger(input.forecast_cost_cents) || input.forecast_cost_cents < 0) {
    errors.forecast_cost_cents = "Forecast cost must be 0 or more.";
  }
  if (!isIsoDate(input.start_date)) {
    errors.start_date = "Start date must be a valid date in YYYY-MM-DD format.";
  }
  if (!isIsoDate(input.deadline)) {
    errors.deadline = "Deadline must be a valid date in YYYY-MM-DD format.";
  } else if (isIsoDate(input.start_date) && input.deadline < input.start_date) {
    errors.deadline = "Deadline must be on or after the start date.";
  }
  if (!isPriority(input.priority)) {
    errors.priority = "Priority must be high, medium or low.";
  }
  if (!Number.isInteger(input.progress) || input.progress < 0 || input.progress > 100) {
    errors.progress = "Progress must be a whole number from 0 to 100.";
  }
  return errors;
}

export function validateEmployeeInput(input: EmployeeInput): FieldErrors {
  const errors: FieldErrors = {};
  if (typeof input.name !== "string" || input.name.trim().length === 0) {
    errors.name = "Name must contain at least one non-whitespace character.";
  }
  if (typeof input.role !== "string" || input.role.trim().length === 0) {
    errors.role = "Role must contain at least one non-whitespace character.";
  }
  if (
    !Number.isInteger(input.weekly_capacity_hours) ||
    input.weekly_capacity_hours < 1 ||
    input.weekly_capacity_hours > 168
  ) {
    errors.weekly_capacity_hours = "Weekly capacity must be a whole number from 1 to 168.";
  }
  return errors;
}

function mapKeys(
  errors: FieldErrors,
  fieldToDraft: Record<string, string>,
): FieldErrors {
  const mapped: FieldErrors = {};
  for (const [field, message] of Object.entries(errors)) {
    mapped[fieldToDraft[field] ?? field] = message;
  }
  return mapped;
}

export function validateProjectDraft(draft: ProjectDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (draft.name.trim().length === 0) errors.name = "Enter a project name.";

  const budget = parseDollarsToCents(draft.budget);
  if (budget === null) {
    errors.budget = "Enter a budget amount of 0 or more, with up to two decimal places.";
  }
  const forecast = parseDollarsToCents(draft.forecast);
  if (forecast === null) {
    errors.forecast = "Enter a forecast cost of 0 or more, with up to two decimal places.";
  }
  if (draft.startDate.trim().length === 0) {
    errors.startDate = "Choose a start date.";
  } else if (!isIsoDate(draft.startDate)) {
    errors.startDate = "Enter a valid start date (YYYY-MM-DD).";
  }
  if (draft.deadline.trim().length === 0) {
    errors.deadline = "Choose a deadline.";
  } else if (!isIsoDate(draft.deadline)) {
    errors.deadline = "Enter a valid deadline (YYYY-MM-DD).";
  } else if (isIsoDate(draft.startDate) && draft.deadline < draft.startDate) {
    errors.deadline = "Deadline must be on or after the start date.";
  }
  if (!isPriority(draft.priority)) errors.priority = "Choose a priority.";

  const progress = parseWholeNumber(draft.progress);
  if (progress === null) {
    errors.progress = "Enter a whole number from 0 to 100.";
  } else if (progress < 0 || progress > 100) {
    errors.progress = "Progress must be a whole number from 0 to 100.";
  }

  if (Object.keys(errors).length > 0) return errors;

  const input = projectDraftToInput(draft, { budget, forecast, progress });
  return mapKeys(validateProjectInput(input), PROJECT_FIELD_TO_DRAFT);
}

export function validateEmployeeDraft(draft: EmployeeDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (draft.name.trim().length === 0) errors.name = "Enter a name.";
  if (draft.role.trim().length === 0) errors.role = "Enter a role.";

  const capacity = parseWholeNumber(draft.weeklyCapacityHours);
  if (capacity === null || capacity < 1 || capacity > 168) {
    errors.weeklyCapacityHours = "Enter whole hours from 1 to 168.";
  }

  if (Object.keys(errors).length > 0) return errors;

  const input = employeeDraftToInput(draft, capacity as number);
  return mapKeys(validateEmployeeInput(input), EMPLOYEE_FIELD_TO_DRAFT);
}

export function projectDraftToInput(
  draft: ProjectDraft,
  parsed?: { budget: number | null; forecast: number | null; progress: number | null },
): ProjectInput {
  return {
    name: draft.name.trim(),
    budget_cents: parsed?.budget ?? parseDollarsToCents(draft.budget) ?? 0,
    forecast_cost_cents: parsed?.forecast ?? parseDollarsToCents(draft.forecast) ?? 0,
    start_date: draft.startDate.trim(),
    deadline: draft.deadline.trim(),
    priority: isPriority(draft.priority) ? draft.priority : "medium",
    progress: parsed?.progress ?? parseWholeNumber(draft.progress) ?? 0,
  };
}

export function employeeDraftToInput(draft: EmployeeDraft, capacity?: number): EmployeeInput {
  return {
    name: draft.name.trim(),
    role: draft.role.trim(),
    weekly_capacity_hours:
      capacity ?? parseWholeNumber(draft.weeklyCapacityHours) ?? 0,
  };
}

export function mapProjectApiErrors(errors: FieldErrors): FieldErrors {
  return mapKeys(errors, PROJECT_FIELD_TO_DRAFT);
}

export function mapEmployeeApiErrors(errors: FieldErrors): FieldErrors {
  return mapKeys(errors, EMPLOYEE_FIELD_TO_DRAFT);
}

export interface AssignmentDraft {
  employeeId: string;
  projectId: string;
  hours: string;
}

const ASSIGNMENT_FIELD_TO_DRAFT: Record<string, keyof AssignmentDraft> = {
  employee_id: "employeeId",
  project_id: "projectId",
  hours: "hours",
};

export function validateAssignmentInput(input: AssignmentInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!Number.isInteger(input.employee_id) || input.employee_id < 1) {
    errors.employee_id = "Choose an employee.";
  }
  if (!Number.isInteger(input.project_id) || input.project_id < 1) {
    errors.project_id = "Choose a project.";
  }
  if (!isIsoDate(input.week_start)) {
    errors.week_start = "Week start must be a valid date in YYYY-MM-DD format.";
  } else if (!isMonday(input.week_start)) {
    errors.week_start = "Week start must be a Monday.";
  }
  if (!Number.isInteger(input.hours) || input.hours < 1 || input.hours > 168) {
    errors.hours = "Hours must be a whole number from 1 to 168.";
  }
  return errors;
}

export function validateAssignmentDraft(draft: AssignmentDraft): FieldErrors {
  const errors: FieldErrors = {};

  const employeeId = parseWholeNumber(draft.employeeId);
  if (employeeId === null || employeeId < 1) errors.employeeId = "Choose an employee.";

  const projectId = parseWholeNumber(draft.projectId);
  if (projectId === null || projectId < 1) errors.projectId = "Choose a project.";

  const hours = parseWholeNumber(draft.hours);
  if (hours === null || hours < 1 || hours > 168) {
    errors.hours = "Enter whole hours from 1 to 168.";
  }

  return errors;
}

export function assignmentDraftToInput(draft: AssignmentDraft, weekStart: string): AssignmentInput {
  return {
    employee_id: parseWholeNumber(draft.employeeId) ?? 0,
    project_id: parseWholeNumber(draft.projectId) ?? 0,
    week_start: weekStart,
    hours: parseWholeNumber(draft.hours) ?? 0,
  };
}

export function mapAssignmentApiErrors(errors: FieldErrors): FieldErrors {
  return mapKeys(errors, ASSIGNMENT_FIELD_TO_DRAFT);
}
