import type { Metadata } from "next";
import { CreateProjectScreen } from "@/components/projects/ProjectScreens";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  return <CreateProjectScreen />;
}
