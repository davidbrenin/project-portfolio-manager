import { screen } from "@testing-library/react";

/** Returns the employee card that contains the given name heading. */
export function employeeCard(name: string): HTMLElement {
  const heading = screen.getByRole("heading", { level: 2, name });
  const card = heading.closest("li");
  if (!card) throw new Error(`Employee card for ${name} was not found.`);
  return card as HTMLElement;
}
