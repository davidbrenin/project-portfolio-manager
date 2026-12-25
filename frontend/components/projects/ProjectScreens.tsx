"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { useRepository } from "@/components/RepositoryProvider";
import { ErrorState, LoadingState } from "@/components/ui/AsyncStates";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

export function CreateProjectScreen() {
  const repository = useRepository();
  const router = useRouter();

  return (
    <div className="space-y-6">
      <PageHeader
        id="create-project-heading"
        title="New project"
        description="Add a project to the portfolio. Saving returns to the project list."
      />
      <ProjectForm
        submitLabel="Create project"
        onSubmit={async (input) => {
          await repository.createProject(input);
          router.push("/projects");
        }}
      />
    </div>
  );
}

export function EditProjectView({
  projectId,
  onSaved,
}: {
  projectId: number;
  onSaved: () => void;
}) {
  const repository = useRepository();
  const { state, reload } = useAsync(() => repository.getProject(projectId), [
    repository,
    projectId,
  ]);

  if (state.status === "loading") {
    return (
      <div className="space-y-6">
        <PageHeader
          id="edit-project-heading"
          title="Edit project"
          description="Update this project and save your changes."
        />
        <LoadingState label="Loading project" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-6">
        <PageHeader
          id="edit-project-heading"
          title="Edit project"
          description="Update this project and save your changes."
        />
        <ErrorState
          title={`We could not load project ${projectId}.`}
          error={state.error}
          onRetry={reload}
        />
        <Link href="/projects" className={buttonClass("secondary")}>
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        id="edit-project-heading"
        title={`Edit ${state.data.name}`}
        description={`Project ${state.data.id}. Saving returns to the project list.`}
      />
      <ProjectForm
        initialProject={state.data}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await repository.updateProject(projectId, input);
          onSaved();
        }}
      />
    </div>
  );
}

export function EditProjectScreen({ projectId }: { projectId: number }) {
  const router = useRouter();
  return <EditProjectView projectId={projectId} onSaved={() => router.push("/projects")} />;
}
