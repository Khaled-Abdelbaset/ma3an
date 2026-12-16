import { useEffect, useRef } from 'react';

/**
 * Returns `value`, or the last non-empty value while `value` is reloading (undefined or null).
 * A ref (not state) holds the last value, so a new object on every render cannot cause a loop.
 */
export function useKeepPrevious<T>(value: T | null | undefined): T | undefined {
  const last = useRef<T | undefined>(undefined);
  useEffect(() => {
    if (value != null) last.current = value;
  }, [value]);
  // Reading the ref during render is intended: it is the "previous" value, not render input.
  // eslint-disable-next-line react-hooks/refs
  return value ?? last.current;
}
