export type Progress = {
  completed: string[];
  current: string;
  keys: number;
  days: string[];
};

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
