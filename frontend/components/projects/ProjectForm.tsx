"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Field, FormErrorSummary, fieldAria, inputClass, selectClass } from "@/components/ui/FormField";
import { ApiError, errorMessage } from "@/lib/repository";
import { PRIORITIES, type FieldErrors, type Project, type ProjectInput } from "@/lib/types";
import {
  mapProjectApiErrors,
  projectDraftToInput,
  projectToDraft,
  validateProjectDraft,
  type ProjectDraft,
} from "@/lib/validation";

const EMPTY_DRAFT: ProjectDraft = {
  name: "",
  budget: "",
  forecast: "",
  startDate: "",
  deadline: "",
  priority: "",
  progress: "0",
};

const PRIORITY_LABELS: Record<string, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export interface ProjectFormProps {
  initialProject?: Project;
  submitLabel: string;
  onSubmit: (input: ProjectInput) => Promise<void>;
}

export function ProjectForm({ initialProject, submitLabel, onSubmit }: ProjectFormProps) {
  const [draft, setDraft] = useState<ProjectDraft>(() =>
    initialProject ? projectToDraft(initialProject) : EMPTY_DRAFT,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorTick, setErrorTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formError) summaryRef.current?.focus();
  }, [formError, errorTick]);

  function update<K extends keyof ProjectDraft>(field: K, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const validation = validateProjectDraft(draft);
    if (Object.keys(validation).length > 0) {
      showErrors("Check the highlighted fields and try again.", validation);
      return;
    }

    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(projectDraftToInput(draft));
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        showErrors(
          "The API rejected the changes. Check the highlighted fields and try again.",
          mapProjectApiErrors(error.fieldErrors),
        );
      } else {
        showErrors(errorMessage(error), {});
      }
    } finally {
      setSaving(false);
    }
  }

  const errorMessages = Array.from(new Set(Object.values(errors)));

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-6">
      {formError ? (
        <FormErrorSummary summaryRef={summaryRef} title={formError} messages={errorMessages} />
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="mb-5 text-xs font-medium uppercase tracking-wide text-slate-500">
          All fields are required
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="project-name" label="Project name" error={errors.name}>
              <input
                id="project-name"
                type="text"
                className={inputClass}
                value={draft.name}
                onChange={(event) => update("name", event.target.value)}
                {...fieldAria("project-name", { error: errors.name })}
                autoComplete="off"
                required
              />
            </Field>
          </div>

          <Field
            id="project-budget"
            label="Budget"
            hint="US dollars, for example 45000.00. The API stores cents."
            error={errors.budget}
          >
            <input
              id="project-budget"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={draft.budget}
              onChange={(event) => update("budget", event.target.value)}
              {...fieldAria("project-budget", { hint: true, error: errors.budget })}
              autoComplete="off"
              required
            />
          </Field>

          <Field
            id="project-forecast"
            label="Forecast cost"
            hint="US dollars, for example 42000.00. The API stores cents."
            error={errors.forecast}
          >
            <input
              id="project-forecast"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={draft.forecast}
              onChange={(event) => update("forecast", event.target.value)}
              {...fieldAria("project-forecast", { hint: true, error: errors.forecast })}
              autoComplete="off"
              required
            />
          </Field>

          <Field id="project-start-date" label="Start date" hint="YYYY-MM-DD" error={errors.startDate}>
            <input
              id="project-start-date"
              type="date"
              className={inputClass}
              value={draft.startDate}
              onChange={(event) => update("startDate", event.target.value)}
              {...fieldAria("project-start-date", { hint: true, error: errors.startDate })}
              required
            />
          </Field>

          <Field id="project-deadline" label="Deadline" hint="YYYY-MM-DD, on or after the start date" error={errors.deadline}>
            <input
              id="project-deadline"
              type="date"
              className={inputClass}
              value={draft.deadline}
              onChange={(event) => update("deadline", event.target.value)}
              {...fieldAria("project-deadline", { hint: true, error: errors.deadline })}
              required
            />
          </Field>

          <Field id="project-priority" label="Priority" error={errors.priority}>
            <select
              id="project-priority"
              className={selectClass}
              value={draft.priority}
              onChange={(event) => update("priority", event.target.value)}
              {...fieldAria("project-priority", { error: errors.priority })}
              required
            >
              <option value="">Select a priority</option>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </Field>

          <Field id="project-progress" label="Progress" hint="Whole number from 0 to 100" error={errors.progress}>
            <input
              id="project-progress"
              type="number"
              min={0}
              max={100}
              step={1}
              className={inputClass}
              value={draft.progress}
              onChange={(event) => update("progress", event.target.value)}
              {...fieldAria("project-progress", { hint: true, error: errors.progress })}
              required
            />
          </Field>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        <Link href="/projects" className={buttonClass("secondary")}>
          Cancel
        </Link>
        <p aria-live="polite" className="text-xs text-slate-500">
          {saving ? "Saving changes…" : "Changes are saved to the API when you submit."}
        </p>
      </div>
    </form>
  );
}
