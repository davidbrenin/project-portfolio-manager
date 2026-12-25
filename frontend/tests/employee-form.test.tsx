import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmployeeForm } from "@/components/employees/EmployeeForm";
import type { Employee } from "@/lib/types";
import { fieldErrorText } from "./helpers/fieldError";

const EMPLOYEE: Employee = {
  id: 1,
  name: "Alex Morgan",
  role: "Designer",
  weekly_capacity_hours: 40,
};

describe("EmployeeForm", () => {
  it("rejects an invalid weekly capacity without submitting", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<EmployeeForm submitLabel="Create employee" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Employee name"), "Priya Nair");
    await user.type(screen.getByLabelText("Role"), "QA Engineer");
    await user.clear(screen.getByLabelText("Weekly capacity (hours)"));
    await user.type(screen.getByLabelText("Weekly capacity (hours)"), "0");
    await user.click(screen.getByRole("button", { name: "Create employee" }));

    expect(fieldErrorText("Weekly capacity (hours)")).toBe("Enter whole hours from 1 to 168.");
    expect(screen.getByLabelText("Weekly capacity (hours)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits trimmed text and an integer capacity", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<EmployeeForm submitLabel="Create employee" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Employee name"), "  Priya Nair ");
    await user.type(screen.getByLabelText("Role"), " QA Engineer ");
    await user.clear(screen.getByLabelText("Weekly capacity (hours)"));
    await user.type(screen.getByLabelText("Weekly capacity (hours)"), "32");
    await user.click(screen.getByRole("button", { name: "Create employee" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Priya Nair",
      role: "QA Engineer",
      weekly_capacity_hours: 32,
    });
  });

  it("prefills an existing employee and submits the edited role", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(<EmployeeForm initialEmployee={EMPLOYEE} submitLabel="Save changes" onSubmit={onSubmit} />);

    expect(screen.getByLabelText("Employee name")).toHaveValue("Alex Morgan");
    expect(screen.getByLabelText("Role")).toHaveValue("Designer");
    expect(screen.getByLabelText("Weekly capacity (hours)")).toHaveValue(40);

    await user.clear(screen.getByLabelText("Role"));
    await user.type(screen.getByLabelText("Role"), "Lead Designer");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Alex Morgan",
      role: "Lead Designer",
      weekly_capacity_hours: 40,
    });
  });
});
