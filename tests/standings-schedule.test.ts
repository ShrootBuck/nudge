import { expect, test } from "bun:test";
import { standingsDue } from "../src/lib/standings-schedule";

const now = Date.parse("2026-12-14T07:00:00Z");
const day = 86_400_000;
const ago = (days: number) => new Date(now - days * day);

test("unchecked contests are always due", () => {
  for (const startTime of [ago(1), ago(1000), null]) {
    expect(standingsDue({ startTime, standingsCheckedAt: null }, now)).toBe(
      true,
    );
  }
});

test("recent contests refresh once per Tucson date despite job timing drift", () => {
  const startTime = new Date(now - 7 * day + 1);
  expect(standingsDue({ startTime, standingsCheckedAt: ago(0.95) }, now)).toBe(
    true,
  );
  expect(
    standingsDue({ startTime, standingsCheckedAt: ago(0) }, now + 60000),
  ).toBe(false);
});

test("at seven days the 30-day schedule applies, including the exact due date", () => {
  expect(
    standingsDue({ startTime: ago(7), standingsCheckedAt: ago(1) }, now),
  ).toBe(false);
  for (const startTime of [ago(100), null]) {
    expect(standingsDue({ startTime, standingsCheckedAt: ago(29) }, now)).toBe(
      false,
    );
    expect(standingsDue({ startTime, standingsCheckedAt: ago(30) }, now)).toBe(
      true,
    );
  }
});
