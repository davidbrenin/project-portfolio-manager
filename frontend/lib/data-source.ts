import { createApiRepository } from "@/lib/api";
import { createFixtureRepository } from "@/lib/fixtures";
import type { DataSourceKind, PortfolioRepository } from "@/lib/repository";

export const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";
export const DEFAULT_DATA_SOURCE: DataSourceKind = "api";

export interface DataSourceConfig {
  kind: DataSourceKind;
  baseUrl: string;
}

export function resolveDataSourceKind(value: string | undefined): DataSourceKind {
  return value?.trim().toLowerCase() === "fixtures" ? "fixtures" : DEFAULT_DATA_SOURCE;
}

export function resolveApiBaseUrl(value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_API_BASE_URL;
  return trimmed.replace(/\/+$/, "");
}

const config: DataSourceConfig = {
  kind: resolveDataSourceKind(process.env.NEXT_PUBLIC_DATA_SOURCE),
  baseUrl: resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL),
};

let cachedRepository: PortfolioRepository | null = null;

export function getDataSourceConfig(): DataSourceConfig {
  return config;
}

export function getDefaultRepository(): PortfolioRepository {
  if (!cachedRepository) {
    cachedRepository =
      config.kind === "fixtures"
        ? createFixtureRepository()
        : createApiRepository({ baseUrl: config.baseUrl });
  }
  return cachedRepository;
}
