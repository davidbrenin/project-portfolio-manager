"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { getDataSourceConfig } from "@/lib/data-source";
import { FIXTURE_NOTICE } from "@/lib/fixtures";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/projects", label: "Projects" },
  { href: "/employees", label: "Employees" },
  { href: "/resources", label: "Resources" },
  { href: "/risks", label: "Risks" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { kind, baseUrl } = getDataSourceConfig();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-tight">Portfolio Manager</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Meridian Digital
            </span>
          </Link>

          <nav aria-label="Main" className="ml-auto">
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-brand-50 text-brand-900"
                          : "text-slate-600 hover:bg-slate-100 hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
              kind === "fixtures"
                ? "bg-amber-50 text-amber-900 ring-amber-300"
                : "bg-brand-50 text-brand-900 ring-brand-100"
            }`}
          >
            {kind === "fixtures" ? "Fixture data" : "Live API"}
          </span>
        </div>
      </header>

      {kind === "fixtures" ? (
        <div role="status" className="border-b border-amber-200 bg-amber-50">
          <p className="mx-auto w-full max-w-6xl px-4 py-2 text-sm text-amber-900 sm:px-6">
            <strong className="font-semibold">Fixture mode.</strong> {FIXTURE_NOTICE} Set{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">NEXT_PUBLIC_DATA_SOURCE=api</code> to
            use the backend.
          </p>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <p className="mx-auto w-full max-w-6xl px-4 py-4 text-xs text-slate-500 sm:px-6">
          Fictional company data for demonstration. Data source:{" "}
          {kind === "fixtures" ? "bundled fixtures" : `API at ${baseUrl}`}.
        </p>
      </footer>
    </div>
  );
}
