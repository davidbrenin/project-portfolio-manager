import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { RepositoryProvider } from "@/components/RepositoryProvider";
import type { PortfolioRepository } from "@/lib/repository";

export function renderWithRepository(ui: ReactElement, repository: PortfolioRepository) {
  return render(<RepositoryProvider repository={repository}>{ui}</RepositoryProvider>);
}
