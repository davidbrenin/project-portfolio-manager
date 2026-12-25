"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PortfolioRepository } from "@/lib/repository";

const RepositoryContext = createContext<PortfolioRepository | null>(null);

export function RepositoryProvider({
  repository,
  children,
}: {
  repository: PortfolioRepository;
  children: ReactNode;
}) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): PortfolioRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) {
    throw new Error("useRepository must be used inside a RepositoryProvider.");
  }
  return repository;
}
