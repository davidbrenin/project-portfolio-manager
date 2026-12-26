/**
 * Fictional demo records copied from data/seed for offline frontend work.
 * Used only when NEXT_PUBLIC_DATA_SOURCE=fixtures. The UI labels this mode so
 * fixture data is never mistaken for backend data.
 */
import { isMonday } from "@/lib/dates";
import { ApiError, type PortfolioRepository } from "@/lib/repository";
import { buildPortfolioRisk } from "@/lib/portfolio-risk";
import { buildWeeklyLoad } from "@/lib/resource-load";
import type { Assignment, Employee, Project } from "@/lib/types";
import {
  isIsoDate,
  validateAssignmentInput,
  validateEmployeeInput,
  validateProjectInput,
} from "@/lib/validation";

export const FIXTURE_NOTICE =
  "These fictional demo records are bundled with the frontend, not loaded from the API. Changes stay in memory and reset on reload.";

const SEED_PROJECTS: Project[] = [
  {
    id: 1,
    name: "Customer Portal",
    budget_cents: 4500000,
    forecast_cost_cents: 4200000,
    start_date: "2026-12-14",
    deadline: "2027-01-22",
    priority: "high",
    progress: 65,
  },
  {
    id: 2,
    name: "Sales Analytics",
    budget_cents: 2800000,
    forecast_cost_cents: 2650000,
    start_date: "2026-12-21",
    deadline: "2027-02-05",
    priority: "medium",
    progress: 40,
  },
  {
    id: 3,
    name: "Mobile Platform",
    budget_cents: 6000000,
    forecast_cost_cents: 6800000,
    start_date: "2027-01-04",
    deadline: "2027-03-12",
    priority: "high",
    progress: 30,
  },
  {
    id: 4,
    name: "Inventory System",
    budget_cents: 3500000,
    forecast_cost_cents: 3300000,
    start_date: "2026-12-07",
    deadline: "2027-01-15",
    priority: "medium",
    progress: 85,
  },
  {
    id: 5,
    name: "Reporting Upgrade",
    budget_cents: 1800000,
    forecast_cost_cents: 1750000,
    start_date: "2027-01-04",
    deadline: "2027-02-26",
    priority: "low",
    progress: 15,
  },
];

const SEED_EMPLOYEES: Employee[] = [
  { id: 1, name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 40 },
  { id: 2, name: "Sarah Chen", role: "Backend Engineer", weekly_capacity_hours: 40 },
  { id: 3, name: "Daniel Brooks", role: "Frontend Engineer", weekly_capacity_hours: 40 },
  { id: 4, name: "Maya Patel", role: "Data Analyst", weekly_capacity_hours: 35 },
  { id: 5, name: "James Reed", role: "Project Manager", weekly_capacity_hours: 40 },
];

const SEED_ASSIGNMENTS: Assignment[] = [
  { id: 1, project_id: 1, employee_id: 1, week_start: "2027-01-11", hours: 30 },
  { id: 2, project_id: 3, employee_id: 1, week_start: "2027-01-11", hours: 25 },
  { id: 3, project_id: 1, employee_id: 3, week_start: "2027-01-11", hours: 30 },
  { id: 4, project_id: 2, employee_id: 4, week_start: "2027-01-11", hours: 30 },
  { id: 5, project_id: 4, employee_id: 2, week_start: "2027-01-11", hours: 20 },
  { id: 6, project_id: 5, employee_id: 5, week_start: "2027-01-11", hours: 12 },
  { id: 7, project_id: 3, employee_id: 2, week_start: "2027-01-11", hours: 20 },
];

export interface FixtureRepositoryOptions {
  latencyMs?: number;
  projects?: Project[];
  employees?: Employee[];
  assignments?: Assignment[];
}

function cloneRecord<T>(record: T): T {
  return structuredClone(record);
}

function nextId(records: readonly { id: number }[]): number {
  return records.reduce((highest, record) => Math.max(highest, record.id), 0) + 1;
}

export function createFixtureRepository(options: FixtureRepositoryOptions = {}): PortfolioRepository {
  const latencyMs = options.latencyMs ?? 120;
  const projects = structuredClone(options.projects ?? SEED_PROJECTS);
  const employees = structuredClone(options.employees ?? SEED_EMPLOYEES);
  const assignments = structuredClone(options.assignments ?? SEED_ASSIGNMENTS);

  const settle = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, latencyMs);
    });

  function findProject(id: number): Project {
    const project = projects.find((record) => record.id === id);
    if (!project) throw new ApiError(`Project ${id} was not found.`, { status: 404 });
    return project;
  }

  function findEmployee(id: number): Employee {
    const employee = employees.find((record) => record.id === id);
    if (!employee) throw new ApiError(`Employee ${id} was not found.`, { status: 404 });
    return employee;
  }

  function findAssignment(id: number): Assignment {
    const assignment = assignments.find((record) => record.id === id);
    if (!assignment) throw new ApiError(`Assignment ${id} was not found.`, { status: 404 });
    return assignment;
  }

  function assertWeekStart(weekStart: string): void {
    if (!isIsoDate(weekStart)) {
      const message = "Week start must be a valid date in YYYY-MM-DD format.";
      throw new ApiError(message, { status: 422, fieldErrors: { week_start: message } });
    }
    if (!isMonday(weekStart)) {
      const message = "Week start must be a Monday.";
      throw new ApiError(message, { status: 422, fieldErrors: { week_start: message } });
    }
  }

  function assertAssignmentValid(candidate: Assignment, ignoreId?: number): void {
    const errors = validateAssignmentInput(candidate);
    if (Object.keys(errors).length > 0) {
      throw new ApiError("The fixture store rejected the assignment.", {
        status: 422,
        fieldErrors: errors,
      });
    }
    if (!employees.some((employee) => employee.id === candidate.employee_id)) {
      throw new ApiError(`Employee ${candidate.employee_id} was not found.`, { status: 404 });
    }
    if (!projects.some((project) => project.id === candidate.project_id)) {
      throw new ApiError(`Project ${candidate.project_id} was not found.`, { status: 404 });
    }
    const duplicate = assignments.find(
      (assignment) =>
        assignment.employee_id === candidate.employee_id &&
        assignment.project_id === candidate.project_id &&
        assignment.week_start === candidate.week_start &&
        assignment.id !== ignoreId,
    );
    if (duplicate) {
      throw new ApiError(
        "An assignment already exists for this employee, project and week.",
        { status: 409 },
      );
    }
  }

  return {
    source: "fixtures",

    async listProjects() {
      await settle();
      return projects.map(cloneRecord);
    },

    async getProject(id) {
      await settle();
      return cloneRecord(findProject(id));
    },

    async createProject(input) {
      await settle();
      const errors = validateProjectInput(input);
      if (Object.keys(errors).length > 0) {
        throw new ApiError("The fixture store rejected the project.", { status: 422, fieldErrors: errors });
      }
      const project: Project = { ...cloneRecord(input), id: nextId(projects), name: input.name.trim() };
      projects.push(project);
      return cloneRecord(project);
    },

    async updateProject(id, patch) {
      await settle();
      const current = findProject(id);
      const candidate: Project = {
        ...current,
        ...cloneRecord(patch),
        id: current.id,
        name: (patch.name ?? current.name).trim(),
      };
      const errors = validateProjectInput(candidate);
      if (Object.keys(errors).length > 0) {
        throw new ApiError("The fixture store rejected the project.", { status: 422, fieldErrors: errors });
      }
      projects[projects.indexOf(current)] = candidate;
      return cloneRecord(candidate);
    },

    async listEmployees() {
      await settle();
      return employees.map(cloneRecord);
    },

    async getEmployee(id) {
      await settle();
      return cloneRecord(findEmployee(id));
    },

    async createEmployee(input) {
      await settle();
      const errors = validateEmployeeInput(input);
      if (Object.keys(errors).length > 0) {
        throw new ApiError("The fixture store rejected the employee.", { status: 422, fieldErrors: errors });
      }
      const employee: Employee = {
        ...cloneRecord(input),
        id: nextId(employees),
        name: input.name.trim(),
        role: input.role.trim(),
      };
      employees.push(employee);
      return cloneRecord(employee);
    },

    async updateEmployee(id, patch) {
      await settle();
      const current = findEmployee(id);
      const candidate: Employee = {
        ...current,
        ...cloneRecord(patch),
        id: current.id,
        name: (patch.name ?? current.name).trim(),
        role: (patch.role ?? current.role).trim(),
      };
      const errors = validateEmployeeInput(candidate);
      if (Object.keys(errors).length > 0) {
        throw new ApiError("The fixture store rejected the employee.", { status: 422, fieldErrors: errors });
      }
      employees[employees.indexOf(current)] = candidate;
      return cloneRecord(candidate);
    },

    async listAssignments(weekStart) {
      await settle();
      assertWeekStart(weekStart);
      return assignments
        .filter((assignment) => assignment.week_start === weekStart)
        .sort((left, right) => left.id - right.id)
        .map(cloneRecord);
    },

    async createAssignment(input) {
      await settle();
      const assignment: Assignment = { ...cloneRecord(input), id: nextId(assignments) };
      assertAssignmentValid(assignment);
      assignments.push(assignment);
      return cloneRecord(assignment);
    },

    async updateAssignment(id, patch) {
      await settle();
      const current = findAssignment(id);
      const candidate: Assignment = { ...current, ...cloneRecord(patch), id: current.id };
      assertAssignmentValid(candidate, current.id);
      assignments[assignments.indexOf(current)] = candidate;
      return cloneRecord(candidate);
    },

    async deleteAssignment(id) {
      await settle();
      const current = findAssignment(id);
      assignments.splice(assignments.indexOf(current), 1);
    },

    async getWeeklyLoad(weekStart) {
      await settle();
      assertWeekStart(weekStart);
      return buildWeeklyLoad({ weekStart, employees, projects, assignments });
    },

    async getPortfolioRisk(asOf) {
      await settle();
      if (!isIsoDate(asOf)) {
        const message = "Reference date must be a valid date in YYYY-MM-DD format.";
        throw new ApiError(message, { status: 422, fieldErrors: { as_of: message } });
      }
      return buildPortfolioRisk({ asOf, projects, employees, assignments });
    },
  };
}
