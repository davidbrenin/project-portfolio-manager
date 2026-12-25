import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { EditProjectView } from "@/components/projects/ProjectScreens";
import { RepositoryProvider } from "@/components/RepositoryProvider";
import { createFixtureRepository } from "@/lib/fixtures";

describe("EditProjectView", () => {
  it("loads a project and saves edits through the repository", async () => {
    const user = userEvent.setup();
    const repository = createFixtureRepository({ latencyMs: 0 });
    let saved = false;

    render(
      <RepositoryProvider repository={repository}>
        <EditProjectView projectId={1} onSaved={() => { saved = true; }} />
      </RepositoryProvider>,
    );

    expect(await screen.findByLabelText("Project name")).toHaveValue("Customer Portal");
    await user.clear(screen.getByLabelText("Project name"));
    await user.type(screen.getByLabelText("Project name"), "Customer Portal 2027");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(async () => {
      await expect(repository.getProject(1)).resolves.toMatchObject({
        name: "Customer Portal 2027",
      });
    });
    expect(saved).toBe(true);
  });

  it("shows an error state for a project that does not exist", async () => {
    const repository = createFixtureRepository({ latencyMs: 0 });

    render(
      <RepositoryProvider repository={repository}>
        <EditProjectView projectId={99} onSaved={() => {}} />
      </RepositoryProvider>,
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We could not load project 99.");
    expect(alert).toHaveTextContent("Project 99 was not found.");
  });
});
