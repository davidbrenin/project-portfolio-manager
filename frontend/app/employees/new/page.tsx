import type { Metadata } from "next";
import { CreateEmployeeScreen } from "@/components/employees/EmployeeScreens";

export const metadata: Metadata = { title: "New employee" };

export default function NewEmployeePage() {
  return <CreateEmployeeScreen />;
}
