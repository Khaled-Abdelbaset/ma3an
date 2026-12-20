/**
 * The `api.ts` functions return `Result<T>` and never throw. A query function must throw to mark
 * the query as failed, so this turns the failure into an `Error` whose message is the already
 * translated text the screens show.
 */
export function unwrap<T>(result: { data: T; error: null } | { data: null; error: string }): T {
  if (result.error !== null) throw new Error(result.error);
  return result.data;
}

/** The translated message of a failed query, or null. */
export function errorText(error: unknown): string | null {
  if (error == null) return null;
  return error instanceof Error ? error.message : String(error);
}
