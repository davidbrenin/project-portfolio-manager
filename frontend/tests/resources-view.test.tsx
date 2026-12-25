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

describe("ResourcesView", () => {
  it("shows a loading state and then the seeded weekly load", async () => {
    renderWithRepository(<ResourcesView />, createFixtureRepository({ latencyMs: 20 }));

    expect(screen.getByRole("status")).toHaveTextContent("Loading resource load…");

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });

    const alex = employeeCard("Alex Morgan");
    expect(within(alex).getByText("Over capacity by 15 h")).toBeInTheDocument();
    expect(within(alex).getByText("55 h")).toBeInTheDocument();
    expect(within(alex).getByText("15 h")).toBeInTheDocument();
    expect(within(alex).getByText("Customer Portal")).toBeInTheDocument();
    expect(within(alex).getByText("Mobile Platform")).toBeInTheDocument();
    expect(within(alex).getByText("30 h")).toBeInTheDocument();
    expect(within(alex).getByText("25 h")).toBeInTheDocument();

    const meter = within(alex).getByRole("progressbar", { name: "Alex Morgan weekly load" });
    expect(meter).toHaveAttribute("aria-valuemax", "40");
    expect(meter).toHaveAttribute("aria-valuenow", "40");
    expect(meter).toHaveAttribute("aria-valuetext", "55 of 40 hours assigned");

    expect(within(employeeCard("Sarah Chen")).getByText("At capacity")).toBeInTheDocument();
    expect(within(employeeCard("Daniel Brooks")).getByText("10 h available")).toBeInTheDocument();
    expect(within(employeeCard("Maya Patel")).getByText("5 h available")).toBeInTheDocument();
    expect(within(employeeCard("James Reed")).getByText("28 h available")).toBeInTheDocument();

    expect(
      screen.getByText(/5 employees · 7 assignments · 167 h assigned of 195 h capacity/),
    ).toBeInTheDocument();
    expect(screen.getByText("1 employee over capacity")).toBeInTheDocument();
    expect(screen.getByText(/11 Jan 2027 – 17 Jan 2027/)).toBeInTheDocument();
  });

  it("shows the empty week notice and zero loads for a week without assignments", async () => {
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, createFixtureRepository({ latencyMs: 0 }));
    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });

    await user.click(screen.getByRole("button", { name: "Next week" }));

    expect(await screen.findByText("No assignments for this week yet.")).toBeInTheDocument();
    expect(
      await screen.findByText(/5 employees · 0 assignments · 0 h assigned of 195 h capacity/),
    ).toBeInTheDocument();

    const alex = employeeCard("Alex Morgan");
    expect(within(alex).getByText("No assignments this week.")).toBeInTheDocument();
    expect(within(alex).getByText("40 h available")).toBeInTheDocument();
    expect(screen.getByText("No employees over capacity")).toBeInTheDocument();
    expect(screen.getAllByText(/18 Jan 2027 – 24 Jan 2027/).length).toBeGreaterThan(0);
  });

  it("snaps a mid-week date to the Monday of that week", async () => {
    renderWithRepository(<ResourcesView />, createFixtureRepository({ latencyMs: 0 }));
    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });

    const weekInput = screen.getByLabelText("Week starting");
    fireEvent.change(weekInput, { target: { value: "2027-01-13" } });

    await waitFor(() => expect(weekInput).toHaveValue("2027-01-11"));
    expect(screen.getAllByText(/11 Jan 2027 – 17 Jan 2027/).length).toBeGreaterThan(0);
    expect(within(employeeCard("Alex Morgan")).getByText("Over capacity by 15 h")).toBeInTheDocument();
  });

  it("shows an empty state when no employees exist", async () => {
    renderWithRepository(
      <ResourcesView />,
      createFixtureRepository({ latencyMs: 0, employees: [] }),
    );

    expect(await screen.findByText("No employees yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New employee" })).toHaveAttribute(
      "href",
      "/employees/new",
    );
    expect(screen.queryByRole("button", { name: "Add assignment" })).not.toBeInTheDocument();
  });

  it("asks for a project before work can be assigned", async () => {
    renderWithRepository(
      <ResourcesView />,
      createFixtureRepository({ latencyMs: 0, projects: [] }),
    );
    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });

    expect(screen.getByText(/Create a project/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add assignment" })).not.toBeInTheDocument();
  });

  it("shows an API error and recovers on retry", async () => {
    let loadCalls = 0;
    server = await startTestApiServer((request, response) => {
      if (request.url === "/resource-load?week_start=2027-01-11") {
        loadCalls += 1;
        if (loadCalls === 1) {
          return sendJson(response, 500, { detail: "Database unavailable" });
        }
        return sendJson(response, 200, LOAD);
      }
      if (request.url === "/projects") return sendJson(response, 200, [PROJECT]);
      return sendJson(response, 404, { detail: "Not found" });
    });

    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, createApiRepository({ baseUrl: server.baseUrl }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not load the resources for this week.");
    expect(alert).toHaveTextContent("status 500");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Alex Morgan" })).toBeInTheDocument();
    expect(screen.getByText(/1 assignment · 30 h assigned of 40 h capacity/)).toBeInTheDocument();
  });
});
