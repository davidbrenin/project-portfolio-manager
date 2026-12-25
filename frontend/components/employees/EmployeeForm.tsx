"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Field, FormErrorSummary, fieldAria, inputClass } from "@/components/ui/FormField";
import { ApiError, errorMessage } from "@/lib/repository";
import type { Employee, EmployeeInput, FieldErrors } from "@/lib/types";
import {
  employeeDraftToInput,
  employeeToDraft,
  mapEmployeeApiErrors,
  validateEmployeeDraft,
  type EmployeeDraft,
} from "@/lib/validation";

const EMPTY_DRAFT: EmployeeDraft = {
  name: "",
  role: "",
  weeklyCapacityHours: "40",
};

export interface EmployeeFormProps {
  initialEmployee?: Employee;
  submitLabel: string;
  onSubmit: (input: EmployeeInput) => Promise<void>;
}

export function EmployeeForm({ initialEmployee, submitLabel, onSubmit }: EmployeeFormProps) {
  const [draft, setDraft] = useState<EmployeeDraft>(() =>
    initialEmployee ? employeeToDraft(initialEmployee) : EMPTY_DRAFT,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorTick, setErrorTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (formError) summaryRef.current?.focus();
  }, [formError, errorTick]);

  function update<K extends keyof EmployeeDraft>(field: K, value: string) {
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

    const validation = validateEmployeeDraft(draft);
    if (Object.keys(validation).length > 0) {
      showErrors("Check the highlighted fields and try again.", validation);
      return;
    }

    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(employeeDraftToInput(draft));
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        showErrors(
          "The API rejected the changes. Check the highlighted fields and try again.",
          mapEmployeeApiErrors(error.fieldErrors),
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
          <Field id="employee-name" label="Employee name" error={errors.name}>
            <input
              id="employee-name"
              type="text"
              className={inputClass}
              value={draft.name}
              onChange={(event) => update("name", event.target.value)}
              {...fieldAria("employee-name", { error: errors.name })}
              autoComplete="off"
              required
            />
          </Field>

          <Field id="employee-role" label="Role" error={errors.role}>
            <input
              id="employee-role"
              type="text"
              className={inputClass}
              value={draft.role}
              onChange={(event) => update("role", event.target.value)}
              {...fieldAria("employee-role", { error: errors.role })}
              autoComplete="off"
              required
            />
          </Field>

          <Field
            id="employee-capacity"
            label="Weekly capacity (hours)"
            hint="Whole number from 1 to 168"
            error={errors.weeklyCapacityHours}
          >
            <input
              id="employee-capacity"
              type="number"
              min={1}
              max={168}
              step={1}
              className={inputClass}
              value={draft.weeklyCapacityHours}
              onChange={(event) => update("weeklyCapacityHours", event.target.value)}
              {...fieldAria("employee-capacity", { hint: true, error: errors.weeklyCapacityHours })}
              required
            />
          </Field>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        <Link href="/employees" className={buttonClass("secondary")}>
          Cancel
        </Link>
        <p aria-live="polite" className="text-xs text-slate-500">
          {saving ? "Saving changes…" : "Changes are saved to the API when you submit."}
        </p>
      </div>
    </form>
  );
}
