import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AssignmentForm } from "@/components/resources/AssignmentForm";
import { createApiRepository } from "@/lib/api";
import { createFixtureRepository } from "@/lib/fixtures";
import type { AssignmentInput, EmployeeWeekLoad, Project } from "@/lib/types";
import { fieldErrorText } from "./helpers/fieldError";
import { sendJson, startTestApiServer, type TestApiServer } from "./helpers/testServer";

const WEEK_START = "2027-01-11";
const WEEK_LABEL = "11 Jan 2027 – 17 Jan 2027";

let employees: EmployeeWeekLoad[] = [];
let projects: Project[] = [];
let server: TestApiServer | undefined;

beforeAll(async () => {
  const repository = createFixtureRepository({ latencyMs: 0 });
  employees = (await repository.getWeeklyLoad(WEEK_START)).employees;
  projects = await repository.listProjects();
});

afterEach(async () => {
  await server?.close();
  server = undefined;
});

function renderForm(overrides: Partial<Parameters<typeof AssignmentForm>[0]> = {}) {
  const onSubmit = vi.fn<(input: AssignmentInput) => Promise<void>>().mockResolvedValue(undefined);
  const onCancel = vi.fn();
  render(
    <AssignmentForm
      mode="create"
      weekStart={WEEK_START}
      weekLabel={WEEK_LABEL}
      employees={employees}
      projects={projects}
      onCancel={onCancel}
      onSubmit={onSubmit}
      {...overrides}
    />,
  );
  return { onSubmit, onCancel };
}

describe("AssignmentForm", () => {
  it("blocks submission with field errors when the form is empty", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Check the highlighted fields and try again.")).toBeInTheDocument();
    expect(fieldErrorText("Employee")).toBe("Choose an employee.");
    expect(fieldErrorText("Project")).toBe("Choose a project.");
    expect(fieldErrorText("Hours")).toBe("Enter whole hours from 1 to 168.");
  });

  it("rejects hours outside the contract range", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.selectOptions(screen.getByLabelText("Employee"), "2");
    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "169");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(fieldErrorText("Hours")).toBe("Enter whole hours from 1 to 168.");
  });

  it("submits the contract payload for a valid new assignment", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.selectOptions(screen.getByLabelText("Employee"), "2");
    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "12");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        employee_id: 2,
        project_id: 2,
        week_start: WEEK_START,
        hours: 12,
      }),
    );
  });

  it("warns about duplicate employee, project and week before calling the API", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.selectOptions(screen.getByLabelText("Employee"), "1");
    await user.selectOptions(screen.getByLabelText("Project"), "1");
    await user.type(screen.getByLabelText("Hours"), "5");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "Alex Morgan is already assigned to Customer Portal for this week. Edit that assignment instead.",
      ),
    ).toBeInTheDocument();
  });

  it("prefills an edited assignment and allows keeping its combination", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm({
      mode: "edit",
      initialEmployeeId: 1,
      initialAssignment: {
        assignment_id: 2,
        project_id: 3,
        project_name: "Mobile Platform",
        hours: 25,
      },
    });

    expect(screen.getByRole("heading", { name: "Edit assignment" })).toBeInTheDocument();
    expect(screen.getByLabelText("Employee")).toHaveValue("1");
    expect(screen.getByLabelText("Project")).toHaveValue("3");
    expect(screen.getByLabelText("Hours")).toHaveValue(25);

    const hours = screen.getByLabelText("Hours");
    await user.clear(hours);
    await user.type(hours, "10");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        employee_id: 1,
        project_id: 3,
        week_start: WEEK_START,
        hours: 10,
      }),
    );
  });

  it("shows server field errors returned as 422", async () => {
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 422, {
        detail: [{ loc: ["body", "hours"], msg: "Input should be between 1 and 168" }],
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });
    const user = userEvent.setup();
    renderForm({
      onSubmit: async (input) => {
        await repository.createAssignment(input);
      },
    });

    await user.selectOptions(screen.getByLabelText("Employee"), "2");
    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "4");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    await waitFor(() =>
      expect(fieldErrorText("Hours")).toBe("Input should be between 1 and 168"),
    );
    expect(screen.getByText(/The API rejected the changes/)).toBeInTheDocument();
  });

  it("shows the duplicate message returned as 409", async () => {
    const detail = "Assignment already exists for this employee, project and week.";
    server = await startTestApiServer((_request, response) => sendJson(response, 409, { detail }));
    const repository = createApiRepository({ baseUrl: server.baseUrl });
    const user = userEvent.setup();
    renderForm({
      onSubmit: async (input) => {
        await repository.createAssignment(input);
      },
    });

    await user.selectOptions(screen.getByLabelText("Employee"), "1");
    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "5");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    await waitFor(() => expect(screen.getByText(detail)).toBeInTheDocument());
  });

  it("cancels without submitting", async () => {
    const user = userEvent.setup();
    const { onSubmit, onCancel } = renderForm();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
