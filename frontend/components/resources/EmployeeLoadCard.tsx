import type { AssignmentBreakdown, EmployeeWeekLoad } from "@/lib/types";

type LoadTone = "overload" | "atCapacity" | "available";

const STATUS_STYLES: Record<LoadTone, string> = {
  overload: "bg-rose-50 text-rose-800 ring-rose-200",
  atCapacity: "bg-amber-50 text-amber-800 ring-amber-200",
  available: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

function describeLoad(load: EmployeeWeekLoad): { tone: LoadTone; label: string } {
  if (load.overload_hours > 0) {
    return { tone: "overload", label: `Over capacity by ${load.overload_hours} h` };
  }
  if (load.assigned_hours === load.capacity_hours) {
    return { tone: "atCapacity", label: "At capacity" };
  }
  return { tone: "available", label: `${load.available_hours} h available` };
}

export interface EmployeeLoadCardProps {
  load: EmployeeWeekLoad;
  onAdd: (employeeId: number) => void;
  onEdit: (employeeId: number, assignment: AssignmentBreakdown) => void;
  onRemove: (employeeId: number, assignment: AssignmentBreakdown) => void;
}

export function EmployeeLoadCard({ load, onAdd, onEdit, onRemove }: EmployeeLoadCardProps) {
  const status = describeLoad(load);
  const overloaded = load.overload_hours > 0;
  const percent =
    load.capacity_hours > 0
      ? Math.min(100, Math.round((load.assigned_hours / load.capacity_hours) * 100))
      : 0;

  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{load.name}</h2>
          <p className="text-xs text-slate-500">{load.role}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[status.tone]}`}
        >
          {status.label}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-slate-50 px-2 py-2">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Capacity
          </dt>
          <dd className="text-sm font-semibold tabular-nums text-ink">{load.capacity_hours} h</dd>
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-2">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Assigned
          </dt>
          <dd
            className={`text-sm font-semibold tabular-nums ${overloaded ? "text-rose-700" : "text-ink"}`}
          >
            {load.assigned_hours} h
          </dd>
        </div>
        <div className={`rounded-lg px-2 py-2 ${overloaded ? "bg-rose-50" : "bg-slate-50"}`}>
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            {overloaded ? "Overload" : "Available"}
          </dt>
          <dd
            className={`text-sm font-semibold tabular-nums ${overloaded ? "text-rose-700" : "text-ink"}`}
          >
            {overloaded ? `${load.overload_hours} h` : `${load.available_hours} h`}
          </dd>
        </div>
      </dl>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={load.capacity_hours}
        aria-valuenow={Math.min(load.assigned_hours, load.capacity_hours)}
        aria-valuetext={`${load.assigned_hours} of ${load.capacity_hours} hours assigned`}
        aria-label={`${load.name} weekly load`}
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={`h-full rounded-full ${overloaded ? "bg-rose-500" : "bg-brand-600"}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-5 flex-1">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Projects this week
        </h3>
        {load.assignments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No assignments this week.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {load.assignments.map((assignment) => (
              <li
                key={assignment.assignment_id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{assignment.project_name}</p>
                  <p className="text-xs text-slate-500">{assignment.hours} h</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onEdit(load.employee_id, assignment)}
                    aria-label={`Edit ${assignment.project_name} assignment for ${load.name}`}
                    className="text-sm font-semibold text-brand-700 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(load.employee_id, assignment)}
                    aria-label={`Remove ${assignment.project_name} assignment for ${load.name}`}
                    className="text-sm font-semibold text-rose-700 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={() => onAdd(load.employee_id)}
        className="mt-4 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        Assign project
      </button>
    </li>
  );
}
