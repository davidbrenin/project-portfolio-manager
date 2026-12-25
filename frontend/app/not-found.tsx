import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Not found</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">This page does not exist</h1>
      <p className="mt-2 text-sm text-slate-600">
        The record or page you asked for is not part of the portfolio workspace.
      </p>
      <Link href="/" className={`${buttonClass()} mt-6`}>
        Back to overview
      </Link>
    </div>
  );
}
