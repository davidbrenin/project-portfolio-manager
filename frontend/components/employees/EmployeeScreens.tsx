"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmployeeForm } from "@/components/employees/EmployeeForm";
import { useRepository } from "@/components/RepositoryProvider";
import { ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

export function CreateEmployeeScreen() {
  const repository = useRepository();
  const router = useRouter();

  return (
    <div className="space-y-6">
      <PageHeader
        id="create-employee-heading"
        title="New employee"
        description="Add an employee and their weekly capacity. Saving returns to the employee list."
      />
      <EmployeeForm
        submitLabel="Create employee"
        onSubmit={async (input) => {
          await repository.createEmployee(input);
          router.push("/employees");
        }}
      />
    </div>
  );
}

export function EditEmployeeView({
  employeeId,
  onSaved,
}: {
  employeeId: number;
  onSaved: () => void;
}) {
  const repository = useRepository();
  const { state, reload } = useAsync(() => repository.getEmployee(employeeId), [
    repository,
    employeeId,
  ]);

  if (state.status === "loading") {
    return (
      <div className="space-y-6">
        <PageHeader
          id="edit-employee-heading"
          title="Edit employee"
          description="Update this employee and save your changes."
        />
        <LoadingState label="Loading employee" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-6">
        <PageHeader
          id="edit-employee-heading"
          title="Edit employee"
          description="Update this employee and save your changes."
        />
        <ErrorState
          title={`We could not load employee ${employeeId}.`}
          error={state.error}
          onRetry={reload}
        />
        <Link href="/employees" className={buttonClass("secondary")}>
          Back to employees
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        id="edit-employee-heading"
        title={`Edit ${state.data.name}`}
        description={`Employee ${state.data.id}. Saving returns to the employee list.`}
      />
      <EmployeeForm
        initialEmployee={state.data}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await repository.updateEmployee(employeeId, input);
          onSaved();
        }}
      />
    </div>
  );
}

export function EditEmployeeScreen({ employeeId }: { employeeId: number }) {
  const router = useRouter();
  return <EditEmployeeView employeeId={employeeId} onSaved={() => router.push("/employees")} />;
}
