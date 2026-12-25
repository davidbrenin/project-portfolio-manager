import { describe, expect, it } from "vitest";
import {
  assignmentDraftToInput,
  mapAssignmentApiErrors,
  validateAssignmentDraft,
  validateAssignmentInput,
} from "@/lib/validation";

const VALID_DRAFT = { employeeId: "1", projectId: "3", hours: "25" };

describe("validateAssignmentDraft", () => {
  it("accepts a complete draft", () => {
    expect(validateAssignmentDraft(VALID_DRAFT)).toEqual({});
  });

  it("requires an employee, a project and hours", () => {
    expect(validateAssignmentDraft({ employeeId: "", projectId: "", hours: "" })).toEqual({
      employeeId: "Choose an employee.",
      projectId: "Choose a project.",
      hours: "Enter whole hours from 1 to 168.",
    });
  });

  it("rejects hours outside 1 to 168 and fractional hours", () => {
    expect(validateAssignmentDraft({ ...VALID_DRAFT, hours: "0" }).hours).toBe(
      "Enter whole hours from 1 to 168.",
    );
    expect(validateAssignmentDraft({ ...VALID_DRAFT, hours: "169" }).hours).toBe(
      "Enter whole hours from 1 to 168.",
    );
    expect(validateAssignmentDraft({ ...VALID_DRAFT, hours: "2.5" }).hours).toBe(
      "Enter whole hours from 1 to 168.",
    );
    expect(validateAssignmentDraft({ ...VALID_DRAFT, hours: "-4" }).hours).toBe(
      "Enter whole hours from 1 to 168.",
    );
  });

  it("converts the draft into the API payload for the selected week", () => {
    expect(assignmentDraftToInput(VALID_DRAFT, "2027-01-11")).toEqual({
      employee_id: 1,
      project_id: 3,
      week_start: "2027-01-11",
      hours: 25,
    });
  });
});

describe("validateAssignmentInput", () => {
  const VALID_INPUT = {
    employee_id: 1,
    project_id: 3,
    week_start: "2027-01-11",
    hours: 25,
  };

  it("accepts a contract-shaped assignment", () => {
    expect(validateAssignmentInput(VALID_INPUT)).toEqual({});
  });

  it("requires week starts to be Mondays", () => {
    expect(validateAssignmentInput({ ...VALID_INPUT, week_start: "2027-01-12" }).week_start).toBe(
      "Week start must be a Monday.",
    );
    expect(validateAssignmentInput({ ...VALID_INPUT, week_start: "2027-02-30" }).week_start).toBe(
      "Week start must be a valid date in YYYY-MM-DD format.",
    );
  });

  it("rejects invalid hours and references", () => {
    expect(validateAssignmentInput({ ...VALID_INPUT, hours: 0 }).hours).toBe(
      "Hours must be a whole number from 1 to 168.",
    );
    expect(validateAssignmentInput({ ...VALID_INPUT, hours: 169 }).hours).toBe(
      "Hours must be a whole number from 1 to 168.",
    );
    expect(validateAssignmentInput({ ...VALID_INPUT, employee_id: 0 }).employee_id).toBe(
      "Choose an employee.",
    );
    expect(validateAssignmentInput({ ...VALID_INPUT, project_id: 0 }).project_id).toBe(
      "Choose a project.",
    );
  });

  it("maps API field names onto form fields", () => {
    expect(
      mapAssignmentApiErrors({
        employee_id: "Choose an employee.",
        project_id: "Choose a project.",
        hours: "Bad hours.",
      }),
    ).toEqual({
      employeeId: "Choose an employee.",
      projectId: "Choose a project.",
      hours: "Bad hours.",
    });
  });
});
