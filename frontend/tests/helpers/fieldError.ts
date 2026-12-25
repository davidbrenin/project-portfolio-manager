import { screen } from "@testing-library/react";

/** Reads the field-level error message wired through aria-describedby. */
export function fieldErrorText(label: string): string | null {
  const input = screen.getByLabelText(label);
  const describedBy = input.getAttribute("aria-describedby") ?? "";
  const errorId = describedBy
    .split(" ")
    .filter(Boolean)
    .find((id) => id.endsWith("-error"));
  if (!errorId) return null;
  return document.getElementById(errorId)?.textContent ?? null;
}
