"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { useRepository } from "@/components/RepositoryProvider";
import { formatIsoDate, formatPercent, formatUsd } from "@/lib/format";
import type { Project } from "@/lib/types";
import { useAsync } from "@/lib/useAsync";

function ProjectTable({ projects }: { projects: Project[] }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500" aria-live="polite">
        {projects.length} {projects.length === 1 ? "project" : "projects"}
      </p>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <caption className="sr-only">Projects</caption>
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Project
                </th>
                <th scope="col" className="px-4 py-3">
                  Priority
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Budget
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Forecast
                </th>
                <th scope="col" className="px-4 py-3">
                  Schedule
                </th>
                <th scope="col" className="px-4 py-3">
                  Progress
                </th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((project) => (
                <tr key={project.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link
                      href={`/projects/${project.id}/edit`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {project.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={project.priority} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatUsd(project.budget_cents)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatUsd(project.forecast_cost_cents)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <span className="block">{formatIsoDate(project.start_date)}</span>
                    <span className="block text-xs text-slate-500">
                      to {formatIsoDate(project.deadline)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <progress
                        className="h-1.5 w-16 accent-brand-600"
                        max={100}
                        value={project.progress}
                        aria-label={`${project.name} progress`}
                      >
                        {formatPercent(project.progress)}
                      </progress>
                      <span className="tabular-nums text-slate-700">
                        {formatPercent(project.progress)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/projects/${project.id}/edit`}
                      aria-label={`Edit ${project.name}`}
                      className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ProjectsView() {
  const repository = useRepository();
  const { state, reload } = useAsync(() => repository.listProjects(), [repository]);

  return (
    <section aria-labelledby="projects-heading" className="space-y-6">
      <PageHeader
        id="projects-heading"
        title="Projects"
        description="Track budget, forecast cost, schedule and progress for every project."
        actions={
          <Link href="/projects/new" className={buttonClass()}>
            New project
          </Link>
        }
      />

      {state.status === "loading" ? <LoadingState label="Loading projects" /> : null}

      {state.status === "error" ? (
        <ErrorState title="We could not load the projects." error={state.error} onRetry={reload} />
      ) : null}

      {state.status === "success" && state.data.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create the first project to start tracking budget, schedule and progress."
          action={
            <Link href="/projects/new" className={buttonClass()}>
              New project
            </Link>
          }
        />
      ) : null}

      {state.status === "success" && state.data.length > 0 ? (
        <ProjectTable projects={state.data} />
      ) : null}
    </section>
  );
}
