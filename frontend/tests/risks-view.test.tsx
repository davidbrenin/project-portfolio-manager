import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { RisksView } from "@/components/risks/RisksView";
import { createApiRepository } from "@/lib/api";
import { createFixtureRepository } from "@/lib/fixtures";
import type { PortfolioRisk } from "@/lib/types";
import { renderWithRepository } from "./helpers/render";
import { riskCard } from "./helpers/riskCard";
import { sendJson, startTestApiServer, type TestApiServer } from "./helpers/testServer";

const PAYLOAD: PortfolioRisk = {
  as_of: "2027-01-11",
  week_start: "2027-01-11",
  projects: [
    {
      id: 3,
      name: "Mobile Platform",
      priority: "high",
      budget_cents: 6_000_000,
      forecast_cost_cents: 6_800_000,
      budget_variance_cents: 800_000,
      start_date: "2027-01-04",
      deadline: "2027-03-12",
      progress: 30,
      expected_progress: 10,
      schedule_gap: -20,
      severity: "high",
      risks: [{ code: "budget_overrun", detail: "Forecast exceeds budget by 800000 cents." }],
    },
  ],
};

let server: TestApiServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

function summary(): HTMLElement {
  return screen.getByTestId("risk-summary");
}

describe("RisksView", () => {
  it("shows a loading state and then the seeded risk assessment", async () => {
    renderWithRepository(<RisksView />, createFixtureRepository({ latencyMs: 10 }));

    expect(screen.getByRole("status")).toHaveTextContent("Loading portfolio risks");

    await screen.findByRole("article", { name: "Mobile Platform" });
    expect(summary()).toHaveTextContent("5 projects · 1 high · 1 medium · 3 no risk");
    expect(screen.getByTestId("risk-window")).toHaveTextContent(
      "Risk date 2027-01-11 · staffing week 2027-01-11",
    );
  });

  it("shows each project in ID order with the numbers behind every flag", async () => {
    renderWithRepository(<RisksView />, createFixtureRepository({ latencyMs: 0 }));
    await screen.findByRole("article", { name: "Mobile Platform" });

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      "Customer Portal",
      "Sales Analytics",
      "Mobile Platform",
      "Inventory System",
      "Reporting Upgrade",
    ]);

    const mobile = riskCard("Mobile Platform");
    expect(within(mobile).getByText("High risk")).toBeInTheDocument();
    expect(within(mobile).getByText("$60,000")).toBeInTheDocument();
    expect(within(mobile).getByText("$68,000")).toBeInTheDocument();
    expect(within(mobile).getByText("$8,000 over budget")).toBeInTheDocument();
    expect(within(mobile).getByText("30%")).toBeInTheDocument();
    expect(within(mobile).getByText("Expected 10%")).toBeInTheDocument();
    expect(within(mobile).getByText("20 points ahead")).toBeInTheDocument();
    expect(
      within(mobile).getByText("Forecast exceeds budget by 800000 cents."),
    ).toBeInTheDocument();
    expect(
      within(mobile).getByText("Alex Morgan is 15 hours over capacity in this week."),
    ).toBeInTheDocument();

    const portal = riskCard("Customer Portal");
    expect(within(portal).getByText("Medium risk")).toBeInTheDocument();
    expect(within(portal).getByText("$3,000 under budget")).toBeInTheDocument();
    expect(within(portal).getByText("Expected 71%")).toBeInTheDocument();
    expect(within(portal).getByText("6 points behind")).toBeInTheDocument();
    expect(
      within(portal).getByText("Alex Morgan is 15 hours over capacity in this week."),
    ).toBeInTheDocument();

    const inventory = riskCard("Inventory System");
    expect(within(inventory).getByText("No risk")).toBeInTheDocument();
    expect(within(inventory).getByText("Expected 89%")).toBeInTheDocument();
    expect(within(inventory).getByText("4 points behind")).toBeInTheDocument();
    expect(
      within(inventory).getByText("No risks flagged for this reference date."),
    ).toBeInTheDocument();
  });

  it("recalculates when the reference date moves to another week", async () => {
    const user = userEvent.setup();
    renderWithRepository(<RisksView />, createFixtureRepository({ latencyMs: 0 }));
    await screen.findByRole("article", { name: "Mobile Platform" });

    await user.click(screen.getByRole("button", { name: "Next week" }));

    await waitFor(() =>
      expect(summary()).toHaveTextContent("5 projects · 2 high · 3 medium · 0 no risk"),
    );
    expect(screen.getByTestId("risk-window")).toHaveTextContent(
      "Risk date 2027-01-18 · staffing week 2027-01-18",
    );
    const inventory = riskCard("Inventory System");
    expect(within(inventory).getByText("High risk")).toBeInTheDocument();
    expect(
      within(inventory).getByText("The deadline was 2027-01-15 and progress is 85%."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Alex Morgan is 15 hours over capacity in this week."),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Demo date" }));
    await waitFor(() =>
      expect(summary()).toHaveTextContent("5 projects · 1 high · 1 medium · 3 no risk"),
    );
  });

  it("validates the reference date input before requesting a new assessment", async () => {
    renderWithRepository(<RisksView />, createFixtureRepository({ latencyMs: 0 }));
    await screen.findByRole("article", { name: "Mobile Platform" });

    const input = screen.getByLabelText("Reference date");
    fireEvent.change(input, { target: { value: "" } });

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a reference date.");
    expect(summary()).toHaveTextContent("5 projects · 1 high · 1 medium · 3 no risk");

    fireEvent.change(input, { target: { value: "2027-01-01" } });

    await waitFor(() =>
      expect(summary()).toHaveTextContent("5 projects · 1 high · 0 medium · 4 no risk"),
    );
    expect(screen.getByTestId("risk-window")).toHaveTextContent(
      "Risk date 2027-01-01 · staffing week 2026-12-28",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no projects to assess", async () => {
    renderWithRepository(
      <RisksView />,
      createFixtureRepository({ latencyMs: 0, projects: [] }),
    );

    expect(await screen.findByText("No projects to assess")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute(
      "href",
      "/projects/new",
    );
    expect(screen.queryByTestId("risk-summary")).not.toBeInTheDocument();
  });

  it("shows an API error and recovers through retry", async () => {
    let failing = true;
    server = await startTestApiServer((request, response) => {
      if (request.url?.startsWith("/portfolio-risk")) {
        if (failing) return sendJson(response, 500, { detail: "Risk service unavailable" });
        return sendJson(response, 200, PAYLOAD);
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const user = userEvent.setup();
    renderWithRepository(<RisksView />, createApiRepository({ baseUrl: server.baseUrl }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not load the portfolio risks.");
    expect(alert).toHaveTextContent("Risk service unavailable");

    failing = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByRole("article", { name: "Mobile Platform" });
    expect(summary()).toHaveTextContent("1 project · 1 high · 0 medium · 0 no risk");
    expect(server.requests.map((request) => request.url)).toEqual([
      "/portfolio-risk?as_of=2027-01-11",
      "/portfolio-risk?as_of=2027-01-11",
    ]);
  });

  it("requests the API for the week selected with the reference date", async () => {
    server = await startTestApiServer((request, response) => {
      if (request.url?.startsWith("/portfolio-risk")) {
        return sendJson(response, 200, PAYLOAD);
      }
      return sendJson(response, 404, { detail: "Not found" });
    });
    const user = userEvent.setup();
    renderWithRepository(<RisksView />, createApiRepository({ baseUrl: server.baseUrl }));
    await screen.findByRole("article", { name: "Mobile Platform" });

    await user.click(screen.getByRole("button", { name: "Next week" }));

    await waitFor(() =>
      expect(server?.requests.at(-1)?.url).toBe("/portfolio-risk?as_of=2027-01-18"),
    );
  });
});
