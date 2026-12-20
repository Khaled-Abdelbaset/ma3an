/** What lowering a counter's goal does to today's counts (F10: today's counts are capped). */
export type TargetImpact =
  | { warn: false }
  | {
      warn: true;
      /** The highest count anyone has today; it will drop to `newTarget`. */
      highest: number;
      newTarget: number;
      /** How many people have a count above the new goal (1 or more). */
      cutCount: number;
    };

/**
 * Decides whether saving a lower goal would cut anyone's progress today. Pure on purpose, so the
 * rule is tested without a screen. `countsToday` holds each person's count for this habit today.
 * No warning when the goal is raised or unchanged, or when nobody's count is above the new goal.
 */
export function targetLoweringImpact(
  oldTarget: number,
  newTarget: number,
  countsToday: readonly number[],
): TargetImpact {
  if (newTarget >= oldTarget) return { warn: false };
  const cut = countsToday.filter((count) => count > newTarget);
  if (cut.length === 0) return { warn: false };
  return { warn: true, highest: Math.max(...cut), newTarget, cutCount: cut.length };
}
