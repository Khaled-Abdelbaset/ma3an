## Summary

<!-- What changed and why, in 2-4 sentences. Explain non-obvious design choices. -->

## Jira

<!-- Link the issue, e.g. MA3-14. Use the same key in the PR title: "MA3-14: short summary". -->

## Changes

-

## How to test

<!-- Steps a reviewer can follow. Say which parts were tested on a real Android device. -->

## Acceptance criteria

<!-- Copy them from the Jira issue and tick each one. Mark anything not tested on a device. -->

- [ ]

## Checklist

- [ ] Commits are small and each starts with `MA3-<n>:`
- [ ] Branch is up to date with `main`
- [ ] `npx tsc --noEmit`, `npm run lint` and `npm test` pass
- [ ] Database changes are migrations in `supabase/migrations`, with RLS on new tables
- [ ] No secrets, `.env` or `google-services.json` committed
- [ ] Arabic UI text and RTL checked (UI changes)
- [ ] Docs updated if behavior or setup changed
