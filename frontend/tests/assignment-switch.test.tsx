import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ResourcesView } from "@/components/resources/ResourcesView";
import { createFixtureRepository } from "@/lib/fixtures";
import { employeeCard } from "./helpers/employeeCard";
import { renderWithRepository } from "./helpers/render";

async function renderLoaded() {
  const repository = createFixtureRepository({ latencyMs: 0 });
  const user = userEvent.setup();
  renderWithRepository(<ResourcesView />, repository);
  await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });
  return { repository, user };
}

describe("assignment editor identity", () => {
  it("shows the selected assignment when switching between editors", async () => {
    const { repository, user } = await renderLoaded();

    await user.click(
      screen.getByRole("button", { name: "Edit Mobile Platform assignment for Alex Morgan" }),
    );
    expect(screen.getByLabelText("Project")).toHaveValue("3");
    expect(screen.getByLabelText("Hours")).toHaveValue(25);

    await user.click(
      screen.getByRole("button", { name: "Edit Customer Portal assignment for Alex Morgan" }),
    );

    expect(screen.getByLabelText("Employee")).toHaveValue("1");
    expect(screen.getByLabelText("Project")).toHaveValue("1");
    expect(screen.getByLabelText("Hours")).toHaveValue(30);

    const hours = screen.getByLabelText("Hours");
    await user.clear(hours);
    await user.type(hours, "12");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Edit assignment" })).not.toBeInTheDocument(),
    );
    await screen.findByRole("heading", { level: 2, name: "Alex Morgan" });

    const load = await repository.getWeeklyLoad("2027-01-11");
    const alex = load.employees[0];
    expect(alex.assignments).toEqual([
      { assignment_id: 1, project_id: 1, project_name: "Customer Portal", hours: 12 },
      { assignment_id: 2, project_id: 3, project_name: "Mobile Platform", hours: 25 },
    ]);
    expect(alex.assigned_hours).toBe(37);
  });

  it("resets a create draft when an assignment editor is opened", async () => {
    const { user } = await renderLoaded();

    await user.click(
      within(employeeCard("James Reed")).getByRole("button", { name: "Assign project" }),
    );
    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "9");
    expect(screen.getByRole("heading", { name: "New assignment" })).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Edit Customer Portal assignment for Alex Morgan" }),
    );

    expect(screen.getByRole("heading", { name: "Edit assignment" })).toBeInTheDocument();
    expect(screen.getByLabelText("Employee")).toHaveValue("1");
    expect(screen.getByLabelText("Project")).toHaveValue("1");
    expect(screen.getByLabelText("Hours")).toHaveValue(30);
  });

  it("clears an edit draft when a new assignment is started", async () => {
    const { user } = await renderLoaded();

    await user.click(
      screen.getByRole("button", { name: "Edit Mobile Platform assignment for Alex Morgan" }),
    );
    expect(screen.getByLabelText("Hours")).toHaveValue(25);

    await user.click(
      within(employeeCard("James Reed")).getByRole("button", { name: "Assign project" }),
    );

    expect(screen.getByRole("heading", { name: "New assignment" })).toBeInTheDocument();
    expect(screen.getByLabelText("Employee")).toHaveValue("5");
    expect(screen.getByLabelText("Project")).toHaveValue("");
    expect(screen.getByLabelText("Hours")).toHaveValue(null);
  });

  it("saves a switched create draft against the last selected employee", async () => {
    const { repository, user } = await renderLoaded();

    await user.click(
      within(employeeCard("Alex Morgan")).getByRole("button", { name: "Assign project" }),
    );
    expect(screen.getByLabelText("Employee")).toHaveValue("1");
    await user.type(screen.getByLabelText("Hours"), "5");

    await user.click(
      within(employeeCard("James Reed")).getByRole("button", { name: "Assign project" }),
    );
    expect(screen.getByLabelText("Employee")).toHaveValue("5");
    expect(screen.getByLabelText("Hours")).toHaveValue(null);

    await user.selectOptions(screen.getByLabelText("Project"), "2");
    await user.type(screen.getByLabelText("Hours"), "6");
    await user.click(screen.getByRole("button", { name: "Add assignment" }));

    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "New assignment" })).not.toBeInTheDocument(),
    );
    await screen.findByRole("heading", { level: 2, name: "James Reed" });

    const load = await repository.getWeeklyLoad("2027-01-11");
    expect(load.employees[0].assigned_hours).toBe(55);
    expect(load.employees[4].assigned_hours).toBe(18);
    expect(load.employees[4].assignments).toContainEqual({
      assignment_id: 8,
      project_id: 2,
      project_name: "Sales Analytics",
      hours: 6,
    });
  });
});
