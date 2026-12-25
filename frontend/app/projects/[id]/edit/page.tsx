import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditProjectScreen } from "@/components/projects/ProjectScreens";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isInteger(projectId) || projectId < 1) notFound();
  return <EditProjectScreen projectId={projectId} />;
}
