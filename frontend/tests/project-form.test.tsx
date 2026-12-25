import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { createApiRepository } from "@/lib/api";
import type { Project } from "@/lib/types";
import { fieldErrorText } from "./helpers/fieldError";
import { sendJson, startTestApiServer, type TestApiServer } from "./helpers/testServer";

const PROJECT: Project = {
  id: 1,
  name: "Customer Portal",
  budget_cents: 4_500_000,
  forecast_cost_cents: 4_200_000,
  start_date: "2026-12-14",
  deadline: "2027-01-22",
  priority: "high",
  progress: 65,
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function fillValidProject(user: UserEvent) {
  await user.type(screen.getByLabelText("Project name"), "Customer Portal");
  await user.type(screen.getByLabelText("Budget"), "45000");
  await user.type(screen.getByLabelText("Forecast cost"), "42000.50");
  fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-14" } });
  fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2027-01-22" } });
  await user.selectOptions(screen.getByLabelText("Priority"), "high");
  await user.clear(screen.getByLabelText("Progress"));
  await user.type(screen.getByLabelText("Progress"), "65");
}

describe("ProjectForm", () => {
  it("shows validation messages and does not submit an empty form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<ProjectForm submitLabel="Create project" onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(fieldErrorText("Project name")).toBe("Enter a project name.");
    expect(fieldErrorText("Budget")).toMatch(/Enter a budget amount of 0 or more/);
    expect(fieldErrorText("Forecast cost")).toMatch(/Enter a forecast cost of 0 or more/);
    expect(fieldErrorText("Start date")).toBe("Choose a start date.");
    expect(fieldErrorText("Deadline")).toBe("Choose a deadline.");
    expect(fieldErrorText("Priority")).toBe("Choose a priority.");
    expect(screen.getByLabelText("Project name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert")[0]).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a deadline before the start date", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<ProjectForm submitLabel="Create project" onSubmit={onSubmit} />);

    await fillValidProject(user);
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2026-12-01" } });
    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(fieldErrorText("Deadline")).toBe("Deadline must be on or after the start date.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits dollars as integer cents with a trimmed name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<ProjectForm submitLabel="Create project" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Project name"), "  Data Platform  ");
    await user.type(screen.getByLabelText("Budget"), "10000.50");
    await user.type(screen.getByLabelText("Forecast cost"), "9000");
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2027-02-01" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2027-03-01" } });
    await user.selectOptions(screen.getByLabelText("Priority"), "medium");
    await user.clear(screen.getByLabelText("Progress"));
    await user.type(screen.getByLabelText("Progress"), "10");
    await user.click(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Data Platform",
      budget_cents: 1_000_050,
      forecast_cost_cents: 900_000,
      start_date: "2027-02-01",
      deadline: "2027-03-01",
      priority: "medium",
      progress: 10,
    });
  });

  it("prefills an existing project and submits the edited values", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<ProjectForm initialProject={PROJECT} submitLabel="Save changes" onSubmit={onSubmit} />);

    expect(screen.getByLabelText("Project name")).toHaveValue("Customer Portal");
    expect(screen.getByLabelText("Budget")).toHaveValue("45000.00");
    expect(screen.getByLabelText("Forecast cost")).toHaveValue("42000.00");
    expect(screen.getByLabelText("Priority")).toHaveValue("high");
    expect(screen.getByLabelText("Progress")).toHaveValue(65);

    await user.clear(screen.getByLabelText("Project name"));
    await user.type(screen.getByLabelText("Project name"), "Customer Portal v2");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Customer Portal v2",
      budget_cents: 4_500_000,
      forecast_cost_cents: 4_200_000,
      start_date: "2026-12-14",
      deadline: "2027-01-22",
      priority: "high",
      progress: 65,
    });
  });

  it("shows field errors returned by the API and keeps the entered values", async () => {
    const user = userEvent.setup();
    server = await startTestApiServer((_request, response) =>
      sendJson(response, 422, {
        detail: [
          {
            loc: ["body", "budget_cents"],
            msg: "Input should be greater than or equal to 0",
            type: "value_error",
          },
        ],
      }),
    );
    const repository = createApiRepository({ baseUrl: server.baseUrl });
    render(
      <ProjectForm
        submitLabel="Create project"
        onSubmit={async (input) => {
          await repository.createProject(input);
        }}
      />,
    );

    await fillValidProject(user);
    await user.click(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() =>
      expect(fieldErrorText("Budget")).toBe("Input should be greater than or equal to 0"),
    );
    expect(
      screen.getByText("The API rejected the changes. Check the highlighted fields and try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Project name")).toHaveValue("Customer Portal");
    expect(screen.getByLabelText("Budget")).toHaveAttribute("aria-invalid", "true");

    await user.clear(screen.getByLabelText("Budget"));
    await user.type(screen.getByLabelText("Budget"), "50000");
    expect(fieldErrorText("Budget")).toBeNull();
  });

  it("shows a general error when the API cannot be reached", async () => {
    const user = userEvent.setup();
    const repository = createApiRepository({ baseUrl: "http://127.0.0.1:1" });
    render(
      <ProjectForm
        submitLabel="Create project"
        onSubmit={async (input) => {
          await repository.createProject(input);
        }}
      />,
    );

    await fillValidProject(user);
    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText(/Cannot reach the API at http:\/\/127\.0\.0\.1:1/)).toBeInTheDocument();
    expect(screen.getByLabelText("Project name")).toHaveValue("Customer Portal");
  });
});
