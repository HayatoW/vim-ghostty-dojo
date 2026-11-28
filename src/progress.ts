export type Progress = {
  completed: string[];
  current: string;
  keys: number;
  days: string[];
};

export type OsPreference = "mac" | "linux";
export type PageId = "learn" | "reference" | "progress";

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Normalize and deduplicate stored progress so damaged or repeated values never skew stats. */
export function normalizeProgress(
  raw: unknown,
  lessonIds: readonly string[],
  defaultLessonId: string,
): Progress {
  const empty: Progress = {
    completed: [],
    current: defaultLessonId,
    keys: 0,
    days: [],
  };
  if (!raw || typeof raw !== "object") return empty;
  const p = raw as Record<string, unknown>;
  if (!Array.isArray(p.completed) || !Array.isArray(p.days)) return empty;
  const validLessons = new Set(lessonIds);
  const completed = [
    ...new Set(
      p.completed.filter(
        (id): id is string => typeof id === "string" && validLessons.has(id),
      ),
    ),
  ];
  const days = [
    ...new Set(
      p.days
        .filter((d): d is string => typeof d === "string")
        .map((d) => d.trim())
        .filter(isValidIsoDate),
    ),
  ];
  return {
    completed,
    current:
      typeof p.current === "string" && validLessons.has(p.current)
        ? p.current
        : defaultLessonId,
    keys:
      typeof p.keys === "number" && Number.isFinite(p.keys)
        ? Math.floor(Math.max(0, p.keys))
        : 0,
    days,
  };
}

/** Merge additive learning records with the latest storage value before writing. */
export function mergeProgress(
  current: Progress,
  latest: Progress,
  next: Progress,
): Progress {
  return {
    current: next.current,
    completed: [...new Set([...latest.completed, ...next.completed])],
    days: [...new Set([...latest.days, ...next.days])],
    keys:
      Math.max(current.keys, latest.keys) +
      Math.max(0, next.keys - current.keys),
  };
}

/**
 * Find the next uncompleted lesson after `currentIndex`, wrapping around from the start.
 * Returns -1 when every lesson has been completed.
 */
export function nextIncompleteLessonIndex(
  lessonIds: readonly string[],
  completed: readonly string[],
  currentIndex: number,
): number {
  const done = new Set(completed);
  for (let offset = 1; offset <= lessonIds.length; offset++) {
    const candidate = (currentIndex + offset) % lessonIds.length;
    if (!done.has(lessonIds[candidate])) return candidate;
  }
  return -1;
}

/** Map a URL hash to a known page; ignore anchor hashes like #main. */
export function parsePageHash(hash: string): PageId {
  const normalized = hash.replace(/^#/, "").toLowerCase();
  if (normalized === "reference" || normalized === "progress")
    return normalized;
  return "learn";
}

/** Case-insensitive, whitespace-trimmed substring match for cheat sheet search. */
export function matchesCheatSheetQuery(
  haystack: string,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return haystack.toLowerCase().includes(q);
}
