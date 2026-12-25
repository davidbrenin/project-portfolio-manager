import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditEmployeeScreen } from "@/components/employees/EmployeeScreens";

export const metadata: Metadata = { title: "Edit employee" };

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  if (!Number.isInteger(employeeId) || employeeId < 1) notFound();
  return <EditEmployeeScreen employeeId={employeeId} />;
}
