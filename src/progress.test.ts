import { expect, it } from "vitest";
import {
  matchesCheatSheetQuery,
  mergeProgress,
  nextIncompleteLessonIndex,
  normalizeProgress,
  parsePageHash,
} from "./progress";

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

it("deduplicates stored completed lessons and days and sanitizes invalid values", () => {
  const ids = ["motions", "words", "insert"];
  const normalized = normalizeProgress(
    {
      completed: ["motions", "motions", "unknown", 42],
      current: "missing",
      keys: 12.9,
      days: ["2026-11-28", "2026-11-28", "2026-02-30", "not-a-date", " ", ""],
    },
    ids,
    "motions",
  );
  expect(normalized).toEqual({
    completed: ["motions"],
    current: "motions",
    keys: 12,
    days: ["2026-11-28"],
  });
});

it("finds the next uncompleted lesson when finishing out of order", () => {
  const ids = ["motions", "words", "insert", "workflow"];
  // Finished the last lesson first -> wraps around to the first uncompleted lesson.
  expect(nextIncompleteLessonIndex(ids, ["workflow"], 3)).toBe(0);
  // Finished lesson 0 when lesson 1 is already done -> skips to lesson 2.
  expect(nextIncompleteLessonIndex(ids, ["motions", "words"], 0)).toBe(2);
  // Finished lesson 0 last when all others were already done -> returns -1.
  expect(nextIncompleteLessonIndex(ids, ids, 0)).toBe(-1);
});

it("parses page hashes and ignores skip-link anchors", () => {
  expect(parsePageHash("#reference")).toBe("reference");
  expect(parsePageHash("#progress")).toBe("progress");
  expect(parsePageHash("#main")).toBe("learn");
  expect(parsePageHash("")).toBe("learn");
});

it("matches cheat sheet queries case-insensitively and ignores surrounding spaces", () => {
  expect(matchesCheatSheetQuery("右に分割 new_split:right Ctrl + Shift + O", "  SPLIT ")).toBe(true);
  expect(matchesCheatSheetQuery("右に分割 new_split:right Ctrl + Shift + O", "ctrl + shift")).toBe(true);
  expect(matchesCheatSheetQuery("右に分割 new_split:right ⌘ D", "linux")).toBe(false);
  expect(matchesCheatSheetQuery("右に分割", "   ")).toBe(true);
});
