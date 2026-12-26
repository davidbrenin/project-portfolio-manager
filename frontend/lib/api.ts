import { ApiError, type PortfolioRepository } from "@/lib/repository";
import type {
  Assignment,
  AssignmentInput,
  AssignmentPatch,
  Employee,
  EmployeeInput,
  EmployeePatch,
  FieldErrors,
  PortfolioRisk,
  Project,
  ProjectInput,
  ProjectPatch,
  WeeklyLoad,
} from "@/lib/types";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiRepositoryOptions {
  baseUrl: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

interface RequestOptions {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

function readFieldName(location: unknown): string | null {
  if (!Array.isArray(location)) return null;
  for (let index = location.length - 1; index >= 0; index -= 1) {
    const part = location[index];
    if (typeof part === "string" && part !== "body") return part;
  }
  return null;
}

function fieldErrorsFromDetail(detail: unknown): FieldErrors {
  const errors: FieldErrors = {};
  if (!Array.isArray(detail)) return errors;
  for (const entry of detail) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as { loc?: unknown; msg?: unknown };
    const field = readFieldName(record.loc);
    if (!field || field in errors) continue;
    errors[field] =
      typeof record.msg === "string" && record.msg.length > 0 ? record.msg : "Invalid value.";
  }
  return errors;
}

async function toApiError(response: Response): Promise<ApiError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const detail =
    payload && typeof payload === "object" && "detail" in payload
      ? (payload as { detail: unknown }).detail
      : undefined;

  if (response.status === 422) {
    const fieldErrors = fieldErrorsFromDetail(detail);
    const message =
      Object.keys(fieldErrors).length > 0
        ? "The API rejected the request. Correct the highlighted fields and try again."
        : "The API rejected the request (422).";
    return new ApiError(message, { status: response.status, fieldErrors });
  }

  if (response.status === 404) {
    return new ApiError(
      typeof detail === "string" ? `Not found: ${detail}` : "The requested record was not found (404).",
      { status: response.status },
    );
  }

  if (response.status === 409) {
    return new ApiError(
      typeof detail === "string" && detail.length > 0
        ? detail
        : "An assignment already exists for this employee, project and week.",
      { status: response.status },
    );
  }

  if (response.status >= 500) {
    const suffix = typeof detail === "string" && detail.length > 0 ? ` ${detail}` : "";
    return new ApiError(`The API returned an error (status ${response.status}).${suffix}`, {
      status: response.status,
    });
  }

  if (typeof detail === "string" && detail.length > 0) {
    return new ApiError(detail, { status: response.status });
  }

  return new ApiError(`The API returned an error (status ${response.status}).`, {
    status: response.status,
  });
}

export function createApiRepository({
  baseUrl,
  fetchImpl,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
}: ApiRepositoryOptions): PortfolioRepository {
  const root = normalizeBaseUrl(baseUrl);
  const send: FetchLike = fetchImpl ?? ((input, init) => fetch(input, init));

  async function request<T>(path: string, options: RequestOptions): Promise<T> {
    const url = `${root}${path}`;
    const init: RequestInit = {
      method: options.method,
      headers: { Accept: "application/json" },
    };
    if (options.body !== undefined) {
      init.headers = { ...init.headers, "Content-Type": "application/json" };
      init.body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await send(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch (cause) {
      const name = cause instanceof Error ? cause.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new ApiError(
          `The API at ${root} did not respond within ${timeoutMs / 1000} seconds. Check that the backend is running.`,
          { cause },
        );
      }
      throw new ApiError(
        `Cannot reach the API at ${root}. Check that the backend is running and that NEXT_PUBLIC_API_BASE_URL points to it.`,
        { cause },
      );
    }

    if (!response.ok) throw await toApiError(response);
    if (response.status === 204) return undefined as T;

    const text = await response.text();
    if (text.trim().length === 0) return undefined as T;

    try {
      return JSON.parse(text) as T;
    } catch (cause) {
      throw new ApiError(
        `The API returned an unreadable response (status ${response.status}).`,
        { status: response.status, cause },
      );
    }
  }

  return {
    source: "api",
    listProjects: () => request<Project[]>("/projects", { method: "GET" }),
    getProject: (id) => request<Project>(`/projects/${id}`, { method: "GET" }),
    createProject: (input: ProjectInput) =>
      request<Project>("/projects", { method: "POST", body: input }),
    updateProject: (id, patch: ProjectPatch) =>
      request<Project>(`/projects/${id}`, { method: "PATCH", body: patch }),
    listEmployees: () => request<Employee[]>("/employees", { method: "GET" }),
    getEmployee: (id) => request<Employee>(`/employees/${id}`, { method: "GET" }),
    createEmployee: (input: EmployeeInput) =>
      request<Employee>("/employees", { method: "POST", body: input }),
    updateEmployee: (id, patch: EmployeePatch) =>
      request<Employee>(`/employees/${id}`, { method: "PATCH", body: patch }),
    listAssignments: (weekStart) =>
      request<Assignment[]>(`/assignments?week_start=${encodeURIComponent(weekStart)}`, {
        method: "GET",
      }),
    createAssignment: (input: AssignmentInput) =>
      request<Assignment>("/assignments", { method: "POST", body: input }),
    updateAssignment: (id, patch: AssignmentPatch) =>
      request<Assignment>(`/assignments/${id}`, { method: "PATCH", body: patch }),
    deleteAssignment: (id) => request<void>(`/assignments/${id}`, { method: "DELETE" }),
    getWeeklyLoad: (weekStart) =>
      request<WeeklyLoad>(`/resource-load?week_start=${encodeURIComponent(weekStart)}`, {
        method: "GET",
      }),
    getPortfolioRisk: (asOf) =>
      request<PortfolioRisk>(`/portfolio-risk?as_of=${encodeURIComponent(asOf)}`, {
        method: "GET",
      }),
  };
}
