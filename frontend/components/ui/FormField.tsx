import type { ReactNode, RefObject } from "react";

export const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/30 aria-invalid:border-red-500 aria-invalid:ring-red-200";

export const selectClass = `${inputClass} pr-8`;

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Field({ id, label, hint, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function fieldAria(id: string, options: { hint?: boolean; error?: string }) {
  const describedBy = [
    options.hint ? `${id}-hint` : null,
    options.error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    "aria-invalid": options.error ? true : undefined,
    "aria-describedby": describedBy.length > 0 ? describedBy : undefined,
  };
}

export interface FormErrorSummaryProps {
  summaryRef: RefObject<HTMLDivElement | null>;
  title: string;
  messages: string[];
}

export function FormErrorSummary({ summaryRef, title, messages }: FormErrorSummaryProps) {
  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      <p className="font-semibold">{title}</p>
      {messages.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
