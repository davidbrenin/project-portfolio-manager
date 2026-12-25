"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { errorMessage } from "@/lib/repository";

export interface DeleteAssignmentDialogProps {
  employeeName: string;
  projectName: string;
  hours: number;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteAssignmentDialog({
  employeeName,
  projectName,
  hours,
  onCancel,
  onConfirm,
}: DeleteAssignmentDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onCancel]);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-assignment-title"
        aria-describedby="delete-assignment-description"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <h2 id="delete-assignment-title" className="text-lg font-semibold text-ink">
          Remove assignment?
        </h2>
        <p id="delete-assignment-description" className="mt-2 text-sm leading-6 text-slate-600">
          Remove {hours} h of {projectName} from {employeeName} for this week? The employee&apos;s
          weekly load is recalculated and this cannot be undone.
        </p>

        {error ? (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy ? "Removing…" : "Remove assignment"}
          </Button>
        </div>
      </div>
    </div>
  );
}
