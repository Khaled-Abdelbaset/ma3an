/**
 * MA3-262 (#26): links for the member photos on the home.
 *
 * `profiles.avatar_url` is a Google https link or a path in the private `avatars` bucket, and a
 * path needs a signed link. A new signed link on every reload would make the photo reload (and
 * flicker) each time a Realtime event refreshes the list, so a link is kept for most of its
 * lifetime and the same text is handed to the Image again. A new photo has a new path, so it
 * is never stale.
 */

/** Signed links last an hour (see `resolveAvatarUrl`); reuse them for 45 minutes. */
export const AVATAR_LINK_TTL_MS = 45 * 60 * 1000;

export type AvatarLinkCache = Map<string, { url: string | null; expires: number }>;

/**
 * Resolves each distinct `avatar_url` once (cached) and returns a map from the stored value to a
 * link the Avatar can draw. Empty values and failed lookups map to nothing (initials show).
 */
export async function resolveAvatarLinks(
  stored: readonly (string | null | undefined)[],
  resolve: (value: string) => Promise<string | null>,
  cache: AvatarLinkCache,
  now: number = Date.now(),
): Promise<Record<string, string>> {
  const values = [...new Set(stored.map((v) => v?.trim()).filter((v): v is string => !!v))];
  const out: Record<string, string> = {};
  await Promise.all(
    values.map(async (value) => {
      const hit = cache.get(value);
      let url: string | null;
      if (hit && hit.expires > now) {
        url = hit.url;
      } else {
        url = await resolve(value);
        // A failed lookup is not cached for long, so the next reload tries again soon.
        cache.set(value, { url, expires: now + (url ? AVATAR_LINK_TTL_MS : 0) });
      }
      if (url) out[value] = url;
    }),
  );
  return out;
}
