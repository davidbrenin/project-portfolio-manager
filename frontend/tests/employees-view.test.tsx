import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmployeesView } from "@/components/employees/EmployeesView";
import { createFixtureRepository } from "@/lib/fixtures";
import { renderWithRepository } from "./helpers/render";

describe("EmployeesView", () => {
  it("lists the five seed employees with roles and capacity", async () => {
    renderWithRepository(<EmployeesView />, createFixtureRepository({ latencyMs: 0 }));

    expect(await screen.findByRole("link", { name: "Alex Morgan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sarah Chen" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Daniel Brooks" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Maya Patel" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "James Reed" })).toBeInTheDocument();
    expect(screen.getByText("5 employees")).toBeInTheDocument();
    expect(screen.getByText("Designer")).toBeInTheDocument();
    expect(screen.getByText("35 h")).toBeInTheDocument();
  });

  it("shows an empty state when there are no employees", async () => {
    renderWithRepository(
      <EmployeesView />,
      createFixtureRepository({ latencyMs: 0, employees: [] }),
    );

    expect(await screen.findByText("No employees yet")).toBeInTheDocument();
    const createLinks = screen.getAllByRole("link", { name: "New employee" });
    expect(createLinks).toHaveLength(2);
    for (const link of createLinks) expect(link).toHaveAttribute("href", "/employees/new");
  });
});
