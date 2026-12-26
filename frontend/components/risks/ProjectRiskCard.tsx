import type { ReactNode } from "react";
import { PriorityBadge } from "@/components/ui/PriorityBadge";
import { formatIsoDate, formatUsd } from "@/lib/format";
import type { ProjectRisk, RiskCode, RiskSeverity, RiskFlag } from "@/lib/types";

const SEVERITY_STYLES: Record<RiskSeverity, { label: string; className: string }> = {
  high: { label: "High risk", className: "bg-rose-50 text-rose-800 ring-rose-200" },
  medium: { label: "Medium risk", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  none: { label: "No risk", className: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
};

const RISK_LABELS: Record<RiskCode, string> = {
  budget_overrun: "Budget overrun",
  overdue: "Overdue",
  schedule_lag: "Schedule lag",
  resource_overload: "Resource overload",
};

function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  const style = SEVERITY_STYLES[severity];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style.className}`}
    >
      {style.label}
    </span>
  );
}

function varianceView(varianceCents: number): { text: string; className: string } {
  if (varianceCents > 0) {
    return { text: `${formatUsd(varianceCents)} over budget`, className: "text-rose-700" };
  }
  if (varianceCents < 0) {
    return {
      text: `${formatUsd(Math.abs(varianceCents))} under budget`,
      className: "text-emerald-700",
    };
  }
  return { text: "On budget", className: "text-slate-700" };
}

function gapView(scheduleGap: number): { text: string; className: string } {
  if (scheduleGap > 0) {
    return {
      text: `${scheduleGap} points behind`,
      className: scheduleGap >= 10 ? "text-rose-700" : "text-slate-700",
    };
  }
  if (scheduleGap < 0) {
    return { text: `${Math.abs(scheduleGap)} points ahead`, className: "text-emerald-700" };
  }
  return { text: "On schedule", className: "text-slate-700" };
}

function Stat({
  label,
  value,
  tone,
  children,
}: {
  label: string;
  value: string;
  tone?: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1 text-sm font-semibold ${tone ?? "text-ink"}`}>{value}</dd>
      {children}
    </div>
  );
}

function RiskItem({ risk }: { risk: RiskFlag }) {
  return (
    <li className="flex flex-wrap items-baseline gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
        {RISK_LABELS[risk.code]}
      </span>
      <span className="text-slate-700">{risk.detail}</span>
    </li>
  );
}

export function ProjectRiskCard({ project }: { project: ProjectRisk }) {
  const variance = varianceView(project.budget_variance_cents);
  const gap = gapView(project.schedule_gap);
  const headingId = `risk-project-${project.id}`;

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-ink">
            {project.name}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {formatIsoDate(project.start_date)} → {formatIsoDate(project.deadline)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="font-semibold uppercase tracking-wide">Priority</span>
          <PriorityBadge priority={project.priority} />
          <SeverityBadge severity={project.severity} />
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Budget" value={formatUsd(project.budget_cents)} />
        <Stat label="Forecast" value={formatUsd(project.forecast_cost_cents)} />
        <Stat label="Variance" value={variance.text} tone={variance.className} />
        <Stat label="Progress" value={`${project.progress}%`}>
          <dd className="mt-1 text-xs text-slate-500">Expected {project.expected_progress}%</dd>
        </Stat>
        <Stat label="Schedule gap" value={gap.text} tone={gap.className}>
          <dd className="mt-1 text-xs text-slate-500">
            Expected minus actual progress
          </dd>
        </Stat>
        <Stat label="Deadline" value={formatIsoDate(project.deadline)} />
      </dl>

      <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        Risk flags
      </h3>
      {project.risks.length === 0 ? (
        <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          No risks flagged for this reference date.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {project.risks.map((risk, index) => (
            <RiskItem key={`${risk.code}-${index}`} risk={risk} />
          ))}
        </ul>
      )}
    </article>
  );
}
