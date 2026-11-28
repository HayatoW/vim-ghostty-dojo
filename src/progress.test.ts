import { expect, it } from "vitest";
import { mergeProgress } from "./progress";

it("preserves lessons and key counts completed in another tab on a stale lesson selection", () => {
  const stale = { completed: [], current: "motions", keys: 0, days: [] };
  const stored = {
    completed: ["motions"],
    current: "words",
    keys: 8,
    days: ["2026-11-28"],
  };
  const merged = mergeProgress(stale, stored, { ...stale, current: "insert" });
  expect(merged).toEqual({ ...stored, current: "insert" });
});

it("adds new input to the latest count and merges distinct completions", () => {
  const stale = { completed: [], current: "motions", keys: 0, days: [] };
  const stored = {
    completed: ["words"],
    current: "words",
    keys: 5,
    days: ["2026-11-27"],
  };
  const merged = mergeProgress(stale, stored, {
    ...stale,
    completed: ["motions"],
    keys: 1,
    days: ["2026-11-28"],
  });
  expect(merged.keys).toBe(6);
  expect(merged.completed).toEqual(["words", "motions"]);
  expect(merged.days).toHaveLength(2);
});
