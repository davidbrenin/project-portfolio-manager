import { screen } from "@testing-library/react";
import type { ProjectRisk } from "@/lib/types";

export function riskCard(name: string): HTMLElement {
  return screen.getByRole("article", { name });
}

export function riskCodes(project: ProjectRisk): string[] {
  return project.risks.map((risk) => risk.code);
}
