"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useRepository } from "@/components/RepositoryProvider";
import type { Employee } from "@/lib/types";
import { useAsync } from "@/lib/useAsync";

function EmployeeTable({ employees }: { employees: Employee[] }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500" aria-live="polite">
        {employees.length} {employees.length === 1 ? "employee" : "employees"}
      </p>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <caption className="sr-only">Employees</caption>
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Employee
                </th>
                <th scope="col" className="px-4 py-3">
                  Role
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Weekly capacity
                </th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((employee) => (
                <tr key={employee.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link
                      href={`/employees/${employee.id}/edit`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {employee.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{employee.role}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {employee.weekly_capacity_hours} h
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/employees/${employee.id}/edit`}
                      aria-label={`Edit ${employee.name}`}
                      className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function EmployeesView() {
  const repository = useRepository();
  const { state, reload } = useAsync(() => repository.listEmployees(), [repository]);

  return (
    <section aria-labelledby="employees-heading" className="space-y-6">
      <PageHeader
        id="employees-heading"
        title="Employees"
        description="Manage the people available to staff projects and their weekly capacity."
        actions={
          <Link href="/employees/new" className={buttonClass()}>
            New employee
          </Link>
        }
      />

      {state.status === "loading" ? <LoadingState label="Loading employees" /> : null}

      {state.status === "error" ? (
        <ErrorState title="We could not load the employees." error={state.error} onRetry={reload} />
      ) : null}

      {state.status === "success" && state.data.length === 0 ? (
        <EmptyState
          title="No employees yet"
          description="Add the first employee to describe who is available to work on projects."
          action={
            <Link href="/employees/new" className={buttonClass()}>
              New employee
            </Link>
          }
        />
      ) : null}

      {state.status === "success" && state.data.length > 0 ? (
        <EmployeeTable employees={state.data} />
      ) : null}
    </section>
  );
}
