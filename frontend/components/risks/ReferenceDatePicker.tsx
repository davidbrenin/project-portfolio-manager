"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/FormField";
import { DEFAULT_REFERENCE_DATE } from "@/lib/config";
import { addDays } from "@/lib/dates";
import { isIsoDate } from "@/lib/validation";

export interface ReferenceDatePickerProps {
  value: string;
  weekLabel: string;
  onChange: (asOf: string) => void;
  disabled?: boolean;
}

export function ReferenceDatePicker({
  value,
  weekLabel,
  onChange,
  disabled = false,
}: ReferenceDatePickerProps) {
  // Keeps an invalid typed value visible until the user corrects it.
  const [typedValue, setTypedValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownValue = typedValue ?? value;

  function selectDate(nextValue: string) {
    setTypedValue(null);
    setError(null);
    onChange(nextValue);
  }

  function handleChange(nextValue: string) {
    if (nextValue.trim().length === 0) {
      setTypedValue(nextValue);
      setError("Choose a reference date.");
      return;
    }
    if (!isIsoDate(nextValue)) {
      setTypedValue(nextValue);
      setError("Enter a valid date in YYYY-MM-DD format.");
      return;
    }

    setTypedValue(null);
    setError(null);
    onChange(nextValue);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div>
          <label htmlFor="reference-date" className="block text-sm font-medium text-ink">
            Reference date
          </label>
          <input
            id="reference-date"
            name="reference-date"
            type="date"
            className={`${inputClass} w-44`}
            value={shownValue}
            disabled={disabled}
            onChange={(event) => handleChange(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "reference-date-error" : "reference-date-hint"}
          />
          <p id="reference-date-hint" className="mt-1 max-w-md text-xs text-slate-500">
            Schedule checks use this date. Staffing uses the week starting {weekLabel}.
          </p>
          {error ? (
            <p id="reference-date-error" role="alert" className="mt-1 text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => selectDate(addDays(value, -7))}
            disabled={disabled}
          >
            Previous week
          </Button>
          <Button
            variant="secondary"
            onClick={() => selectDate(addDays(value, 7))}
            disabled={disabled}
          >
            Next week
          </Button>
          <Button
            variant="secondary"
            onClick={() => selectDate(DEFAULT_REFERENCE_DATE)}
            disabled={disabled || value === DEFAULT_REFERENCE_DATE}
          >
            Demo date
          </Button>
        </div>

        <p className="ml-auto text-sm text-slate-600" aria-live="polite">
          <span className="font-semibold text-ink">{weekLabel}</span>
          <span className="ml-2 text-xs text-slate-500">(staffing week)</span>
        </p>
      </div>
    </div>
  );
}
