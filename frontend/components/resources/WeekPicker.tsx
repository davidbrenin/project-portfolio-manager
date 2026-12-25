"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/FormField";
import { DEFAULT_WEEK_START } from "@/lib/config";
import { addDays, formatWeekRange, mondayOf } from "@/lib/dates";
import { isIsoDate } from "@/lib/validation";

export interface WeekPickerProps {
  weekStart: string;
  onChange: (weekStart: string) => void;
  disabled?: boolean;
}

export function WeekPicker({ weekStart, onChange, disabled = false }: WeekPickerProps) {
  // Keeps an invalid typed value visible until the user corrects it.
  const [typedValue, setTypedValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const value = typedValue ?? weekStart;

  function selectWeek(nextWeekStart: string) {
    setTypedValue(null);
    setError(null);
    onChange(nextWeekStart);
  }

  function handleChange(nextValue: string) {
    if (nextValue.trim().length === 0) {
      setTypedValue(nextValue);
      setError("Choose a week start date.");
      return;
    }
    if (!isIsoDate(nextValue)) {
      setTypedValue(nextValue);
      setError("Enter a valid date in YYYY-MM-DD format.");
      return;
    }

    setTypedValue(null);
    setError(null);
    onChange(mondayOf(nextValue));
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div>
          <label htmlFor="week-start" className="block text-sm font-medium text-ink">
            Week starting
          </label>
          <input
            id="week-start"
            name="week-start"
            type="date"
            className={`${inputClass} w-44`}
            value={value}
            disabled={disabled}
            onChange={(event) => handleChange(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "week-start-error" : "week-start-hint"}
          />
          <p id="week-start-hint" className="mt-1 text-xs text-slate-500">
            Weeks start on Monday; other dates snap to that week.
          </p>
          {error ? (
            <p id="week-start-error" role="alert" className="mt-1 text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => selectWeek(addDays(weekStart, -7))}
            disabled={disabled}
          >
            Previous week
          </Button>
          <Button
            variant="secondary"
            onClick={() => selectWeek(addDays(weekStart, 7))}
            disabled={disabled}
          >
            Next week
          </Button>
          <Button
            variant="secondary"
            onClick={() => selectWeek(DEFAULT_WEEK_START)}
            disabled={disabled || weekStart === DEFAULT_WEEK_START}
          >
            Demo week
          </Button>
        </div>

        <p className="ml-auto text-sm text-slate-600" aria-live="polite">
          <span className="font-semibold text-ink">{formatWeekRange(weekStart)}</span>
          <span className="ml-2 text-xs text-slate-500">(7 days)</span>
        </p>
      </div>
    </div>
  );
}
