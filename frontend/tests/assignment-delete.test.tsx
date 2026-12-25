import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ResourcesView } from "@/components/resources/ResourcesView";
import { createApiRepository } from "@/lib/api";
import { createFixtureRepository } from "@/lib/fixtures";
import type { Project, WeeklyLoad } from "@/lib/types";
import { employeeCard } from "./helpers/employeeCard";
import { renderWithRepository } from "./helpers/render";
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

const LOAD: WeeklyLoad = {
  week_start: "2027-01-11",
  employees: [
    {
      employee_id: 1,
      name: "Alex Morgan",
      role: "Designer",
      capacity_hours: 40,
      assigned_hours: 30,
      overload_hours: 0,
      available_hours: 10,
      assignments: [
        { assignment_id: 1, project_id: 1, project_name: "Customer Portal", hours: 30 },
      ],
    },
  ],
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("assignment removal", () => {
  it("confirms before deleting and keeps the assignment when cancelled", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, repository);

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    await user.click(
      screen.getByRole("button", { name: "Remove Customer Portal assignment for Alex Morgan" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Remove assignment?" });
    expect(
      within(dialog).getByText(/Remove 30 h of Customer Portal from Alex Morgan/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove Customer Portal assignment for Alex Morgan" }),
    ).toBeInTheDocument();
    await expect(repository.listAssignments("2027-01-11")).resolves.toHaveLength(7);
  });

  it("closes the dialog with Escape without deleting", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, repository);

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    await user.click(
      screen.getByRole("button", { name: "Remove Customer Portal assignment for Alex Morgan" }),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(repository.listAssignments("2027-01-11")).resolves.toHaveLength(7);
  });

  it("removes the assignment after confirmation and recalculates the load", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, repository);

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    await user.click(
      screen.getByRole("button", { name: "Remove Customer Portal assignment for Alex Morgan" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Remove assignment?" });
    await user.click(within(dialog).getByRole("button", { name: "Remove assignment" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await screen.findByText(/6 assignments · 137 h assigned of 195 h capacity/);

    const alex = employeeCard("Alex Morgan");
    expect(within(alex).queryByText("Customer Portal")).not.toBeInTheDocument();
    expect(within(alex).getByText("Mobile Platform")).toBeInTheDocument();
    expect(within(alex).getByText("15 h available")).toBeInTheDocument();
    expect(within(alex).getByRole("progressbar", { name: "Alex Morgan weekly load" })).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(screen.getByText("No employees over capacity")).toBeInTheDocument();

    await expect(repository.listAssignments("2027-01-11")).resolves.toHaveLength(6);
    const load = await repository.getWeeklyLoad("2027-01-11");
    expect(load.employees[0]).toMatchObject({ assigned_hours: 25, available_hours: 15 });
  });

  it("keeps the dialog open and shows the API error when deletion fails", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.url?.startsWith("/resource-load")) return sendJson(response, 200, LOAD);
      if (request.url === "/projects") return sendJson(response, 200, [PROJECT]);
      if (request.method === "DELETE" && request.url === "/assignments/1") {
        return sendJson(response, 500, { detail: "Database unavailable" });
      }
      return sendJson(response, 404, { detail: "Not found" });
    });

    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, createApiRepository({ baseUrl: server.baseUrl }));

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    await user.click(
      screen.getByRole("button", { name: "Remove Customer Portal assignment for Alex Morgan" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Remove assignment?" });
    await user.click(within(dialog).getByRole("button", { name: "Remove assignment" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("status 500");
    expect(alert).toHaveTextContent("Database unavailable");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      within(employeeCard("Alex Morgan")).getByText("Customer Portal"),
    ).toBeInTheDocument();
  });
});
