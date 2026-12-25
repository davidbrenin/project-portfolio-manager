import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectsView } from "@/components/projects/ProjectsView";
import { createApiRepository } from "@/lib/api";
import { createFixtureRepository } from "@/lib/fixtures";
import type { Project } from "@/lib/types";
import { renderWithRepository } from "./helpers/render";
import { sendJson, startTestApiServer, type TestApiServer } from "./helpers/testServer";

const MOCK_PROJECT: Project = {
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

describe("ProjectsView", () => {
  it("shows a loading state and then the five seed projects", async () => {
    renderWithRepository(<ProjectsView />, createFixtureRepository({ latencyMs: 20 }));

    expect(screen.getByRole("status")).toHaveTextContent("Loading projects…");

    expect(await screen.findByRole("link", { name: "Customer Portal" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sales Analytics" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mobile Platform" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inventory System" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reporting Upgrade" })).toBeInTheDocument();
    expect(screen.getByText("5 projects")).toBeInTheDocument();
    expect(screen.getByText("$45,000")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Customer Portal progress" })).toHaveValue(65);
  });

  it("shows an empty state when the API returns no projects", async () => {
    renderWithRepository(
      <ProjectsView />,
      createFixtureRepository({ latencyMs: 0, projects: [] }),
    );

    expect(await screen.findByText("No projects yet")).toBeInTheDocument();
    const createLinks = screen.getAllByRole("link", { name: "New project" });
    expect(createLinks).toHaveLength(2);
    for (const link of createLinks) expect(link).toHaveAttribute("href", "/projects/new");
  });

  it("shows an API error state and recovers on retry", async () => {
    server = await startTestApiServer((_request, response) => {
      if (server && server.requests.length === 1) {
        sendJson(response, 500, { detail: "Database unavailable" });
        return;
      }
      sendJson(response, 200, [MOCK_PROJECT]);
    });
    renderWithRepository(<ProjectsView />, createApiRepository({ baseUrl: server.baseUrl }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not load the projects.");
    expect(alert).toHaveTextContent(/status 500/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("link", { name: "Customer Portal" })).toBeInTheDocument();
    await waitFor(() => expect(server?.requests).toHaveLength(2));
  });

  it("shows a network error when the API is unreachable", async () => {
    renderWithRepository(
      <ProjectsView />,
      createApiRepository({ baseUrl: "http://127.0.0.1:1" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Cannot reach the API at http://127.0.0.1:1");
  });
});
