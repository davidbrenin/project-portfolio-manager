"use client";

import Link from "next/link";
import { useState } from "react";
import { AssignmentForm } from "@/components/resources/AssignmentForm";
import { DeleteAssignmentDialog } from "@/components/resources/DeleteAssignmentDialog";
import { EmployeeLoadCard } from "@/components/resources/EmployeeLoadCard";
import { WeekPicker } from "@/components/resources/WeekPicker";
import { useRepository } from "@/components/RepositoryProvider";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { Button, buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { DEFAULT_WEEK_START } from "@/lib/config";
import { formatWeekRange } from "@/lib/dates";
import type { AssignmentBreakdown, AssignmentInput } from "@/lib/types";
import { useAsync } from "@/lib/useAsync";

type FormState =
  | { mode: "create"; employeeId?: number }
  | { mode: "edit"; employeeId: number; assignment: AssignmentBreakdown };

interface PendingDelete {
  employeeName: string;
  assignment: AssignmentBreakdown;
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function ResourcesView() {
  const repository = useRepository();
  const [weekStart, setWeekStart] = useState(DEFAULT_WEEK_START);
  const [form, setForm] = useState<FormState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const { state, reload } = useAsync(async () => {
    const [load, projects] = await Promise.all([
      repository.getWeeklyLoad(weekStart),
      repository.listProjects(),
    ]);
    return { load, projects };
  }, [repository, weekStart]);

  function changeWeek(nextWeekStart: string) {
    setForm(null);
    setPendingDelete(null);
    setWeekStart(nextWeekStart);
  }

  async function saveAssignment(input: AssignmentInput) {
    if (form?.mode === "edit") {
      await repository.updateAssignment(form.assignment.assignment_id, input);
    } else {
      await repository.createAssignment(input);
    }
    setForm(null);
    reload();
  }

  async function removeAssignment() {
    if (!pendingDelete) return;
    await repository.deleteAssignment(pendingDelete.assignment.assignment_id);
    setPendingDelete(null);
    reload();
  }

  const load = state.status === "success" ? state.data.load : null;
  const projects = state.status === "success" ? state.data.projects : [];
  const weekLabel = formatWeekRange(weekStart);

  const totalAssigned = load
    ? load.employees.reduce((total, employee) => total + employee.assigned_hours, 0)
    : 0;
  const totalCapacity = load
    ? load.employees.reduce((total, employee) => total + employee.capacity_hours, 0)
    : 0;
  const assignmentCount = load
    ? load.employees.reduce((total, employee) => total + employee.assignments.length, 0)
    : 0;
  const overloadedCount = load
    ? load.employees.filter((employee) => employee.overload_hours > 0).length
    : 0;

  const canCreate =
    load !== null && load.employees.length > 0 && projects.length > 0 && form === null;

  // Remounting on a new target keeps the draft in step with the selected record.
  const formKey = form
    ? form.mode === "edit"
      ? `edit-${form.assignment.assignment_id}`
      : `create-${form.employeeId ?? "none"}`
    : "closed";

  return (
    <section aria-labelledby="resources-heading" className="space-y-6">
      <PageHeader
        id="resources-heading"
        title="Resources"
        description="Plan weekly work and spot employees whose assignments exceed their capacity."
        actions={
          canCreate ? (
            <Button onClick={() => setForm({ mode: "create" })}>Add assignment</Button>
          ) : undefined
        }
      />

      <WeekPicker
        weekStart={weekStart}
        onChange={changeWeek}
        disabled={state.status === "loading"}
      />

      {state.status === "loading" ? <LoadingState label="Loading resource load" /> : null}

      {state.status === "error" ? (
        <ErrorState
          title="We could not load the resources for this week."
          error={state.error}
          onRetry={reload}
        />
      ) : null}

      {state.status === "success" && load ? (
        <>
          {form ? (
            <AssignmentForm
              key={formKey}
              mode={form.mode}
              weekStart={load.week_start}
              weekLabel={weekLabel}
              employees={load.employees}
              projects={projects}
              initialEmployeeId={form.employeeId}
              initialAssignment={form.mode === "edit" ? form.assignment : undefined}
              onCancel={() => setForm(null)}
              onSubmit={saveAssignment}
            />
          ) : null}

          {load.employees.length === 0 ? (
            <EmptyState
              title="No employees yet"
              description="Add an employee before planning weekly work."
              action={
                <Link href="/employees/new" className={buttonClass()}>
                  New employee
                </Link>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <p aria-live="polite">
                  {plural(load.employees.length, "employee", "employees")} ·{" "}
                  {plural(assignmentCount, "assignment", "assignments")} · {totalAssigned} h
                  assigned of {totalCapacity} h capacity
                </p>
                <p
                  className={overloadedCount > 0 ? "font-semibold text-rose-700" : undefined}
                  aria-live="polite"
                >
                  {overloadedCount === 0
                    ? "No employees over capacity"
                    : `${plural(overloadedCount, "employee", "employees")} over capacity`}
                </p>
              </div>

              {assignmentCount === 0 ? (
                <div
                  role="status"
                  className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600"
                >
                  <span className="font-semibold text-ink">No assignments for this week yet.</span>{" "}
                  Use “Assign project” on an employee to add work for {weekLabel}.
                </div>
              ) : null}

              {projects.length === 0 ? (
                <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <Link href="/projects/new" className="font-semibold underline">
                    Create a project
                  </Link>{" "}
                  before assigning work for this week.
                </p>
              ) : null}

              <ul className="grid gap-4 lg:grid-cols-2">
                {load.employees.map((employee) => (
                  <EmployeeLoadCard
                    key={employee.employee_id}
                    load={employee}
                    onAdd={(employeeId) => setForm({ mode: "create", employeeId })}
                    onEdit={(employeeId, assignment) =>
                      setForm({ mode: "edit", employeeId, assignment })
                    }
                    onRemove={(employeeId, assignment) => {
                      const owner = load.employees.find(
                        (entry) => entry.employee_id === employeeId,
                      );
                      setPendingDelete({
                        employeeName: owner?.name ?? `Employee ${employeeId}`,
                        assignment,
                      });
                    }}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      ) : null}

      {pendingDelete ? (
        <DeleteAssignmentDialog
          employeeName={pendingDelete.employeeName}
          projectName={pendingDelete.assignment.project_name}
          hours={pendingDelete.assignment.hours}
          onCancel={() => setPendingDelete(null)}
          onConfirm={removeAssignment}
        />
      ) : null}
    </section>
  );
}
