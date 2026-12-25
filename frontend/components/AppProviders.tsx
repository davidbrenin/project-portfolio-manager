"use client";

import type { ReactNode } from "react";
import { RepositoryProvider } from "@/components/RepositoryProvider";
import { getDefaultRepository } from "@/lib/data-source";

export function AppProviders({ children }: { children: ReactNode }) {
  return <RepositoryProvider repository={getDefaultRepository()}>{children}</RepositoryProvider>;
}
