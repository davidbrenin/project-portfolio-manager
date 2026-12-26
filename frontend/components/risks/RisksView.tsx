"use client";

import Link from "next/link";
import { useState } from "react";
import { ProjectRiskCard } from "@/components/risks/ProjectRiskCard";
import { ReferenceDatePicker } from "@/components/risks/ReferenceDatePicker";
import { useRepository } from "@/components/RepositoryProvider";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { Button, buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { DEFAULT_REFERENCE_DATE } from "@/lib/config";
import { formatWeekRange, mondayOf } from "@/lib/dates";
import { useAsync } from "@/lib/useAsync";

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function RisksView() {
  const repository = useRepository();
  const [asOf, setAsOf] = useState(DEFAULT_REFERENCE_DATE);

  const { state, reload } = useAsync(
    () => repository.getPortfolioRisk(asOf),
    [repository, asOf],
  );

  const risks = state.status === "success" ? state.data : null;
  const weekStart = mondayOf(asOf);
  const weekLabel = formatWeekRange(weekStart);

  const highCount = risks?.projects.filter((project) => project.severity === "high").length ?? 0;
  const mediumCount =
    risks?.projects.filter((project) => project.severity === "medium").length ?? 0;
  const noneCount = risks?.projects.filter((project) => project.severity === "none").length ?? 0;

  return (
    <section aria-labelledby="risks-heading" className="space-y-6">
      <PageHeader
        id="risks-heading"
        title="Portfolio risks"
        description="Budget, schedule and staffing risks for a reference date. Each flag shows the numbers behind it."
        actions={
          <Button variant="secondary" onClick={reload} disabled={state.status === "loading"}>
            Refresh
          </Button>
        }
      />

      <ReferenceDatePicker
        value={asOf}
        weekLabel={weekLabel}
        onChange={setAsOf}
        disabled={state.status === "loading"}
      />

      {state.status === "loading" ? <LoadingState label="Loading portfolio risks" /> : null}

      {state.status === "error" ? (
        <ErrorState
          title="We could not load the portfolio risks."
          error={state.error}
          onRetry={reload}
        />
      ) : null}

      {risks ? (
        risks.projects.length === 0 ? (
          <EmptyState
            title="No projects to assess"
            description="Create a project to see budget, schedule and staffing risks for this reference date."
            action={
              <Link href="/projects/new" className={buttonClass()}>
                New project
              </Link>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
              <p data-testid="risk-summary" aria-live="polite">
                {plural(risks.projects.length, "project", "projects")} ·{" "}
                <span className={highCount > 0 ? "font-semibold text-rose-700" : undefined}>
                  {highCount} high
                </span>{" "}
                · <span className="font-semibold text-amber-700">{mediumCount} medium</span> ·{" "}
                <span className="font-semibold text-emerald-700">{noneCount} no risk</span>
              </p>
              <p data-testid="risk-window" aria-live="polite">
                Risk date <span className="font-semibold text-ink">{risks.as_of}</span> · staffing
                week <span className="font-semibold text-ink">{risks.week_start}</span>
              </p>
            </div>

            <ul className="space-y-4">
              {risks.projects.map((project) => (
                <li key={project.id}>
                  <ProjectRiskCard project={project} />
                </li>
              ))}
            </ul>

            <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
              <summary className="cursor-pointer font-semibold text-ink">
                How these flags are calculated
              </summary>
              <ul className="mt-3 list-disc space-y-1 pl-5">
                <li>Budget overrun when forecast cost is above budget, including a zero budget.</li>
                <li>
                  Expected progress is the elapsed share of the start-to-deadline window, floored
                  and clamped to 0–100.
                </li>
                <li>
                  Overdue after the deadline with incomplete progress; schedule lag when expected
                  progress leads actual progress by 10 points or more.
                </li>
                <li>
                  Resource overload when an employee with excess hours in the staffing week has an
                  assignment on the project. The whole excess is attributed to the employee.
                </li>
                <li>
                  High severity covers budget overruns and overdue work; other flags are medium.
                </li>
              </ul>
            </details>
          </>
        )
      ) : null}
    </section>
  );
}
