"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import {
  Field,
  FormErrorSummary,
  fieldAria,
  inputClass,
  selectClass,
} from "@/components/ui/FormField";
import { ApiError, errorMessage } from "@/lib/repository";
import type {
  AssignmentBreakdown,
  AssignmentInput,
  EmployeeWeekLoad,
  FieldErrors,
  Project,
} from "@/lib/types";
import {
  assignmentDraftToInput,
  mapAssignmentApiErrors,
  validateAssignmentDraft,
  type AssignmentDraft,
} from "@/lib/validation";

export interface AssignmentFormProps {
  mode: "create" | "edit";
  weekStart: string;
  weekLabel: string;
  employees: EmployeeWeekLoad[];
  projects: Project[];
  initialEmployeeId?: number;
  initialAssignment?: AssignmentBreakdown;
  onCancel: () => void;
  onSubmit: (input: AssignmentInput) => Promise<void>;
}

export function AssignmentForm({
  mode,
  weekStart,
  weekLabel,
  employees,
  projects,
  initialEmployeeId,
  initialAssignment,
  onCancel,
  onSubmit,
}: AssignmentFormProps) {
  const [draft, setDraft] = useState<AssignmentDraft>(() => ({
    employeeId: initialEmployeeId ? String(initialEmployeeId) : "",
    projectId: initialAssignment ? String(initialAssignment.project_id) : "",
    hours: initialAssignment ? String(initialAssignment.hours) : "",
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorTick, setErrorTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formError) summaryRef.current?.focus();
  }, [formError, errorTick]);

  function update<K extends keyof AssignmentDraft>(field: K, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setFormError(null);
    setErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function showErrors(message: string, nextErrors: FieldErrors) {
    setErrors(nextErrors);
    setFormError(message);
    setErrorTick((tick) => tick + 1);
  }

  function existingConflict(employeeId: number, projectId: number) {
    const employee = employees.find((entry) => entry.employee_id === employeeId);
    return {
      employee,
      assignment: employee?.assignments.find(
        (entry) =>
          entry.project_id === projectId &&
          entry.assignment_id !== initialAssignment?.assignment_id,
      ),
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const validation = validateAssignmentDraft(draft);
    if (Object.keys(validation).length > 0) {
      showErrors("Check the highlighted fields and try again.", validation);
      return;
    }

    const conflict = existingConflict(Number(draft.employeeId), Number(draft.projectId));
    if (conflict.employee && conflict.assignment) {
      showErrors(
        `${conflict.employee.name} is already assigned to ${conflict.assignment.project_name} for this week. Edit that assignment instead.`,
        {},
      );
      return;
    }

    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(assignmentDraftToInput(draft, weekStart));
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        showErrors(
          "The API rejected the changes. Check the highlighted fields and try again.",
          mapAssignmentApiErrors(error.fieldErrors),
        );
      } else if (error instanceof ApiError && error.status === 409) {
        showErrors(error.message, {});
      } else {
        showErrors(errorMessage(error), {});
      }
    } finally {
      setSaving(false);
    }
  }

  const errorMessages = Array.from(new Set(Object.values(errors)));
  const submitLabel = mode === "create" ? "Add assignment" : "Save changes";

  return (
    <section
      aria-labelledby="assignment-form-title"
      className="rounded-xl border border-brand-100 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="assignment-form-title" className="text-base font-semibold text-ink">
            {mode === "create" ? "New assignment" : "Edit assignment"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Week starting {weekLabel}. Assignments are stored against the selected week.
          </p>
        </div>
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-900 ring-1 ring-inset ring-brand-100">
          {mode === "create" ? "Creating" : "Editing"}
        </span>
      </div>

      {formError ? (
        <div className="mt-4">
          <FormErrorSummary summaryRef={summaryRef} title={formError} messages={errorMessages} />
        </div>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="mt-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="assignment-employee" label="Employee" error={errors.employeeId}>
            <select
              id="assignment-employee"
              className={selectClass}
              value={draft.employeeId}
              onChange={(event) => update("employeeId", event.target.value)}
              {...fieldAria("assignment-employee", { error: errors.employeeId })}
              disabled={saving}
              required
            >
              <option value="">Select an employee</option>
              {employees.map((employee) => (
                <option key={employee.employee_id} value={employee.employee_id}>
                  {employee.name} — {employee.role} ({employee.assigned_hours} h assigned)
                </option>
              ))}
            </select>
          </Field>

          <Field id="assignment-project" label="Project" error={errors.projectId}>
            <select
              id="assignment-project"
              className={selectClass}
              value={draft.projectId}
              onChange={(event) => update("projectId", event.target.value)}
              {...fieldAria("assignment-project", { error: errors.projectId })}
              disabled={saving}
              required
            >
              <option value="">Select a project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>

          <Field id="assignment-hours" label="Hours" hint="Whole number from 1 to 168" error={errors.hours}>
            <input
              id="assignment-hours"
              type="number"
              min={1}
              max={168}
              step={1}
              className={inputClass}
              value={draft.hours}
              onChange={(event) => update("hours", event.target.value)}
              {...fieldAria("assignment-hours", { hint: true, error: errors.hours })}
              disabled={saving}
              required
            />
          </Field>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Over-allocation is allowed. The employee card shows any hours above capacity.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </Button>
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <p aria-live="polite" className="text-xs text-slate-500">
            {saving ? "Saving the assignment…" : "The weekly load recalculates after saving."}
          </p>
        </div>
      </form>
    </section>
  );
}
