# Git workflow

How we work with git on Ma3an. The rules are enforced by hooks in `.githooks/` (enabled by `npm install`) and, once the repo is on GitHub, by branch protection.

## Principles

- `main` is always releasable. Nobody commits to it directly; it only changes by merging a reviewed branch.
- Work happens on short-lived branches, one per Jira issue. A branch lives for days, not weeks.
- Commits are small and atomic: one logical change each, and the app still builds after every commit.
- History is documentation. Someone reading `git log` a year from now should understand what changed and why.

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Production-ready code. Protected. |
| `MA3-<n>-short-description` | Work on Jira issue `MA3-<n>`, e.g. `MA3-14-misbaha-counter`. |
| `hotfix/MA3-<n>-short-description` | Urgent fix for a bug found in a release build. |

Rules:

- One issue, one branch. Sub-tasks of a story go on the story's branch.
- Branch from an up-to-date `main`: `git switch main && git pull && git switch -c MA3-14-misbaha-counter`.
- Delete the branch after it is merged.
- Don't let a branch drift: rebase on `main` regularly (`git fetch && git rebase origin/main`).

## Commits

Format (checked by the `commit-msg` hook):

```
MA3-14: add vibration at every 33 taps

Optional body: explain WHY, not what. Wrap at about 72 characters.
Mention trade-offs, rejected alternatives and anything a reviewer
should know. Leave a blank line between the subject and the body.
```

- The subject starts with the Jira key, is in the imperative ("add", "fix", "rename"), is at most 72 characters and has no trailing period.
- One logical change per commit. Don't mix a refactor with a feature, or formatting with logic.
- Commit in the order the CLAUDE.md sub-task template follows: database, API, UI, tests.
- Never commit work-in-progress, debug code or commented-out code. Use `git stash` or a draft branch instead.
- Fix a mistake in your own unmerged branch with `git commit --fixup` and `git rebase -i --autosquash` (no force-push after others have reviewed it without telling them).

Good history for one story (F13):

```
MA3-30: add count clamping to bump_checkin
MA3-30: add misbaha screen with tap counting
MA3-30: add vibration at every 33 and at the target
MA3-30: add undo and +10/+100 buttons
MA3-30: add tests for counter limits
```

## Pull requests

1. Push the branch and open a pull request titled `MA3-<n>: <summary>`.
2. Fill in the PR template: summary, how to test, acceptance criteria, checklist.
3. CI must pass (typecheck, lint, tests).
4. Someone other than the author reviews and approves. Address every comment with a commit or a reply.
5. Merge with a **merge commit** (`--no-ff`, "Create a merge commit" on GitHub). This keeps each atomic commit in `main`'s history and gives one merge commit per issue, so a whole story can be reverted at once. Do not squash a multi-commit branch into one commit.
6. Move the Jira issue to **In Review** when the PR opens and to **Done** only after the product owner confirms.

## Keeping main safe

- No direct commits (the `pre-commit` hook blocks them) and no direct pushes (the `pre-push` hook blocks them).
- No force-push to shared branches. Never rewrite `main`.
- Secrets never enter git. The hooks block `.env`, `google-services.json`, keystores and common key formats. If one slips in, treat it as leaked: rotate it, then clean history.
- Schema changes are migrations in `supabase/migrations`, one file per change. Never edit the live database by hand.

## Releases

- Tag each sprint's end on `main`: `git tag -a sprint-1 -m "Sprint 1: sign-in and sync"` then push the tag.
- Release builds come from tagged commits, e.g. `v0.1.0`, built with `eas build --profile apk --platform android`.
- Hotfix: branch from the release tag, fix, open a PR to `main`, tag a patch version.

## GitHub repository settings (when the repo exists)

Protect `main` with these rules:

- Require a pull request before merging, with 1 approval.
- Require status checks to pass (the CI job from MA3-10) and branches to be up to date.
- Require conversation resolution before merging.
- Block force pushes and deletion.
- Allow only merge commits (turn off squash and rebase merging).
- Automatically delete head branches after merge.

## Everyday commands

```bash
git switch main && git pull                    # start from the latest main
git switch -c MA3-14-misbaha-counter           # one branch per issue
git add -p                                     # stage only the hunks for one logical change
git commit                                     # editor opens; write subject and body
git fetch && git rebase origin/main            # catch up with main before the PR
git push -u origin MA3-14-misbaha-counter      # publish the branch, then open the PR
```

Hooks are enabled automatically by `npm install`. To enable them manually: `git config core.hooksPath .githooks`.
