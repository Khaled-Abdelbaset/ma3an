/**
 * "Keep previous content while reloading" as one rule. The data layer (story D1) supplies the
 * flags; screens use the result so a refresh never blanks the screen.
 *
 *  - `skeleton`   first load, nothing to show yet: draw placeholders of the real sizes
 *  - `content`    show the data
 *  - `refreshing` show the previous data (and, if wanted, a quiet indicator)
 *  - `error`      nothing to show and the load failed
 */
export type LoadState = 'skeleton' | 'content' | 'refreshing' | 'error';

export function loadState(input: {
  hasData: boolean;
  loading: boolean;
  error?: boolean;
}): LoadState {
  if (input.hasData) return input.loading ? 'refreshing' : 'content';
  if (input.loading) return 'skeleton';
  return input.error ? 'error' : 'skeleton';
}

/**
 * The data to draw: the new value when there is one, else the last one seen. `undefined` and
 * `null` mean "not loaded", so a reload that briefly clears the value keeps the old content.
 */
export function keepPrevious<T>(
  next: T | null | undefined,
  previous: T | undefined,
): T | undefined {
  return next ?? previous;
}
