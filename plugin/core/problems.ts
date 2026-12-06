// Problems found while drawing (a header card's unknown status, say), kept for the library checks: they run at the end of
// the build and report these with their own. Cleared when a build starts.

const found: string[] = [];

/** Notes a problem for the library checks. */
export function noteProblem(problem: string) {
  if (!found.includes(problem)) found.push(problem);
}

/** The problems noted since the build started. */
export const notedProblems = (): readonly string[] => found;

/** Forgets every noted problem (at the start of a build). */
export function clearProblems() {
  found.length = 0;
}
