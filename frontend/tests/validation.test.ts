import { describe, expect, it } from "vitest";
import {
  employeeDraftToInput,
  isIsoDate,
  parseDollarsToCents,
  projectDraftToInput,
  validateEmployeeDraft,
  validateEmployeeInput,
  validateProjectDraft,
  validateProjectInput,
} from "@/lib/validation";

const VALID_PROJECT_DRAFT = {
  name: " Customer Portal ",
  budget: "45000",
  forecast: "42000.50",
  startDate: "2026-12-14",
  deadline: "2027-01-22",
  priority: "high",
  progress: "65",
};

describe("isIsoDate", () => {
  it("accepts real calendar dates", () => {
    expect(isIsoDate("2027-01-11")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
  });

  it("rejects malformed and impossible dates", () => {
    expect(isIsoDate("2027-1-1")).toBe(false);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("2027-13-01")).toBe(false);
    expect(isIsoDate("not-a-date")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});

describe("parseDollarsToCents", () => {
  it("converts decimal dollars to integer cents", () => {
    expect(parseDollarsToCents("45000")).toBe(4_500_000);
    expect(parseDollarsToCents("42000.50")).toBe(4_200_050);
    expect(parseDollarsToCents(" 0.01 ")).toBe(1);
    expect(parseDollarsToCents("0")).toBe(0);
  });

  it("rejects negative, fractional-cent and non-numeric input", () => {
    expect(parseDollarsToCents("-5")).toBeNull();
    expect(parseDollarsToCents("10.001")).toBeNull();
    expect(parseDollarsToCents("1e3")).toBeNull();
    expect(parseDollarsToCents("1,000")).toBeNull();
    expect(parseDollarsToCents("")).toBeNull();
  });
});

describe("validateProjectDraft", () => {
  it("accepts a complete valid draft", () => {
    expect(validateProjectDraft(VALID_PROJECT_DRAFT)).toEqual({});
  });

  it("reports every missing required field", () => {
    const errors = validateProjectDraft({
      name: "",
      budget: "",
      forecast: "",
      startDate: "",
      deadline: "",
      priority: "",
      progress: "",
    });
    expect(Object.keys(errors).sort()).toEqual([
      "budget",
      "deadline",
      "forecast",
      "name",
      "priority",
      "progress",
      "startDate",
    ]);
  });

  it("rejects negative money", () => {
    const errors = validateProjectDraft({ ...VALID_PROJECT_DRAFT, budget: "-45000" });
    expect(errors.budget).toMatch(/0 or more/);
    expect(errors.name).toBeUndefined();
  });

  it("rejects a deadline before the start date", () => {
    const errors = validateProjectDraft({ ...VALID_PROJECT_DRAFT, deadline: "2026-12-01" });
    expect(errors.deadline).toMatch(/on or after the start date/);
  });

  it("rejects progress outside 0 to 100", () => {
    expect(validateProjectDraft({ ...VALID_PROJECT_DRAFT, progress: "101" }).progress).toMatch(
      /0 to 100/,
    );
    expect(validateProjectDraft({ ...VALID_PROJECT_DRAFT, progress: "-1" }).progress).toMatch(
      /0 to 100/,
    );
    expect(validateProjectDraft({ ...VALID_PROJECT_DRAFT, progress: "6.5" }).progress).toMatch(
      /whole number/,
    );
  });

  it("rejects an unknown priority", () => {
    expect(validateProjectDraft({ ...VALID_PROJECT_DRAFT, priority: "urgent" }).priority).toMatch(
      /priority/i,
    );
  });

  it("converts the draft into the API payload with integer cents", () => {
    expect(projectDraftToInput(VALID_PROJECT_DRAFT)).toEqual({
      name: "Customer Portal",
      budget_cents: 4_500_000,
      forecast_cost_cents: 4_200_050,
      start_date: "2026-12-14",
      deadline: "2027-01-22",
      priority: "high",
      progress: 65,
    });
  });
});

describe("validateEmployeeDraft", () => {
  it("rejects capacity outside 1 to 168", () => {
    const base = { name: "Alex Morgan", role: "Designer", weeklyCapacityHours: "40" };
    expect(validateEmployeeDraft(base)).toEqual({});
    expect(validateEmployeeDraft({ ...base, weeklyCapacityHours: "0" }).weeklyCapacityHours).toBe(
      "Enter whole hours from 1 to 168.",
    );
    expect(validateEmployeeDraft({ ...base, weeklyCapacityHours: "169" }).weeklyCapacityHours).toBe(
      "Enter whole hours from 1 to 168.",
    );
    expect(validateEmployeeDraft({ ...base, weeklyCapacityHours: "40.5" }).weeklyCapacityHours).toBe(
      "Enter whole hours from 1 to 168.",
    );
  });

  it("requires a name and role", () => {
    const errors = validateEmployeeDraft({ name: "  ", role: "", weeklyCapacityHours: "40" });
    expect(errors.name).toBeDefined();
    expect(errors.role).toBeDefined();
  });

  it("trims text fields in the API payload", () => {
    expect(employeeDraftToInput({ name: " Alex Morgan ", role: " Designer ", weeklyCapacityHours: "40" }))
      .toEqual({ name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 40 });
  });
});

describe("contract payload validators", () => {
  it("accepts seed-shaped records", () => {
    expect(
      validateProjectInput({
        name: "Customer Portal",
        budget_cents: 4_500_000,
        forecast_cost_cents: 4_200_000,
        start_date: "2026-12-14",
        deadline: "2027-01-22",
        priority: "high",
        progress: 65,
      }),
    ).toEqual({});
    expect(
      validateEmployeeInput({ name: "Alex Morgan", role: "Designer", weekly_capacity_hours: 40 }),
    ).toEqual({});
  });
});
