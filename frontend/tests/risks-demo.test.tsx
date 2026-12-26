import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RisksView } from "@/components/risks/RisksView";
import { createFixtureRepository } from "@/lib/fixtures";
import { renderWithRepository } from "./helpers/render";
import { riskCard } from "./helpers/riskCard";

describe("milestone 3 demonstration", () => {
  it("shows the seeded portfolio risks for 2027-01-11", async () => {
    renderWithRepository(<RisksView />, createFixtureRepository({ latencyMs: 0 }));

    const mobile = await screen.findByRole("article", { name: "Mobile Platform" });
    expect(within(mobile).getByText("High risk")).toBeInTheDocument();
    expect(within(mobile).getByText("$8,000 over budget")).toBeInTheDocument();
    expect(
      within(mobile).getByText("Alex Morgan is 15 hours over capacity in this week."),
    ).toBeInTheDocument();

    const portal = riskCard("Customer Portal");
    expect(within(portal).getByText("Medium risk")).toBeInTheDocument();
    expect(
      within(portal).getByText("Alex Morgan is 15 hours over capacity in this week."),
    ).toBeInTheDocument();

    expect(
      within(riskCard("Inventory System")).getByText("85%"),
    ).toBeInTheDocument();
    expect(
      within(riskCard("Inventory System")).getByText("No risks flagged for this reference date."),
    ).toBeInTheDocument();

    expect(screen.getByTestId("risk-summary")).toHaveTextContent(
      "5 projects · 1 high · 1 medium · 3 no risk",
    );
  });

  it("recalculates after project and assignment changes when refreshed", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<RisksView />, repository);

    await screen.findByRole("article", { name: "Mobile Platform" });
    expect(screen.getByTestId("risk-summary")).toHaveTextContent(
      "5 projects · 1 high · 1 medium · 3 no risk",
    );

    await repository.updateProject(3, { forecast_cost_cents: 5_000_000 });
    await repository.deleteAssignment(2);

    await user.click(screen.getByRole("button", { name: "Refresh" }));

    await waitFor(() =>
      expect(screen.getByTestId("risk-summary")).toHaveTextContent(
        "5 projects · 0 high · 0 medium · 5 no risk",
      ),
    );

    const mobile = riskCard("Mobile Platform");
    expect(within(mobile).getByText("$10,000 under budget")).toBeInTheDocument();
    expect(
      within(mobile).getByText("No risks flagged for this reference date."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/over capacity in this week/)).not.toBeInTheDocument();
  });
});
