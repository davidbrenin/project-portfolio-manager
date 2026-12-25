import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ResourcesView } from "@/components/resources/ResourcesView";
import { createFixtureRepository } from "@/lib/fixtures";
import { employeeCard } from "./helpers/employeeCard";
import { renderWithRepository } from "./helpers/render";

describe("milestone 2 demonstration", () => {
  it("reduces Mobile Platform from 25 to 10 hours and clears Alex's overload", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, repository);

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    expect(
      within(employeeCard("Alex Morgan")).getByText("Over capacity by 15 h"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 employee over capacity")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Edit Mobile Platform assignment for Alex Morgan" }),
    );

    expect(screen.getByRole("heading", { name: "Edit assignment" })).toBeInTheDocument();
    const hours = screen.getByLabelText("Hours");
    expect(hours).toHaveValue(25);

    await user.clear(hours);
    await user.type(hours, "10");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Edit assignment" })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(within(employeeCard("Alex Morgan")).getByText("At capacity")).toBeInTheDocument(),
    );

    const alex = employeeCard("Alex Morgan");
    expect(within(alex).getByText("At capacity")).toBeInTheDocument();
    expect(within(alex).queryByText("Over capacity by 15 h")).not.toBeInTheDocument();
    expect(within(alex).getByText("10 h")).toBeInTheDocument();
    expect(within(alex).getByText("Customer Portal")).toBeInTheDocument();
    expect(within(alex).getByText("Mobile Platform")).toBeInTheDocument();

    const meter = within(alex).getByRole("progressbar", { name: "Alex Morgan weekly load" });
    expect(meter).toHaveAttribute("aria-valuemax", "40");
    expect(meter).toHaveAttribute("aria-valuenow", "40");
    expect(meter).toHaveAttribute("aria-valuetext", "40 of 40 hours assigned");
    expect(screen.getByText("No employees over capacity")).toBeInTheDocument();

    const load = await repository.getWeeklyLoad("2027-01-11");
    expect(load.employees[0]).toMatchObject({
      assigned_hours: 40,
      overload_hours: 0,
      available_hours: 0,
    });
    expect(load.employees[0].assignments[1]).toMatchObject({ hours: 10 });
  });

  it("creates an assignment from an employee card and recalculates the load", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, repository);

    await screen.findByRole("heading", { level: 2, name: "James Reed" });
    await user.click(
      within(employeeCard("James Reed")).getByRole("button", { name: "Assign project" }),
    );

    expect(screen.getByRole("heading", { name: "New assignment" })).toBeInTheDocument();
    expect(screen.getByLabelText("Employee")).toHaveValue("5");

    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "8");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "New assignment" })).not.toBeInTheDocument(),
    );
    await screen.findByText(/8 assignments · 175 h assigned of 195 h capacity/);

    const james = employeeCard("James Reed");
    expect(within(james).getByText("Sales Analytics")).toBeInTheDocument();
    expect(within(james).getByText("8 h")).toBeInTheDocument();
    expect(within(james).getByText("20 h available")).toBeInTheDocument();

    const load = await repository.getWeeklyLoad("2027-01-11");
    expect(load.employees[4]).toMatchObject({ assigned_hours: 20, available_hours: 20 });
  });

  it("opens an empty assignment form from the page header and cancels it", async () => {
    const user = userEvent.setup();
    renderWithRepository(<ResourcesView />, createFixtureRepository({ latencyMs: 0 }));

    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    expect(screen.getByLabelText("Employee")).toHaveValue("");
    expect(screen.getByLabelText("Project")).toHaveValue("");
    expect(screen.getByLabelText("Hours")).toHaveValue(null);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("heading", { name: "New assignment" })).not.toBeInTheDocument();
  });
});
