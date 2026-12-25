import { describe, expect, it } from "vitest";
import { addDays, formatWeekRange, isMonday, mondayOf } from "@/lib/dates";

describe("date helpers", () => {
  it("identifies Mondays", () => {
    expect(isMonday("2027-01-11")).toBe(true);
    expect(isMonday("2027-01-12")).toBe(false);
    expect(isMonday("2027-01-17")).toBe(false);
    expect(isMonday("not-a-date")).toBe(false);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2027-01-11", 6)).toBe("2027-01-17");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2026-12-28", -28)).toBe("2026-11-30");
    expect(addDays("invalid", 7)).toBe("invalid");
  });

  it("snaps any date to the Monday of its week", () => {
    expect(mondayOf("2027-01-11")).toBe("2027-01-11");
    expect(mondayOf("2027-01-13")).toBe("2027-01-11");
    expect(mondayOf("2027-01-17")).toBe("2027-01-11");
    expect(mondayOf("2027-01-18")).toBe("2027-01-18");
  });

  it("formats the seven day week range", () => {
    expect(formatWeekRange("2027-01-11")).toBe("11 Jan 2027 – 17 Jan 2027");
    expect(formatWeekRange("2026-12-28")).toBe("28 Dec 2026 – 3 Jan 2027");
  });
});
