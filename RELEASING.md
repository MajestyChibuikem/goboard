# Releasing GoBoard

GoBoard ships in numbered releases. Merging to `main` does **not** change the live
site; publishing a release does.

```
feature branch ──PR + CI──▶ main ──▶ staging (Vercel preview of main)
                                │
                     release-please keeps a "chore: release x.y.z" PR open
                                │  merge it when you want to ship
                                ▼
                  tag vX.Y.Z + GitHub Release + checks re-run
                                ▼
                  `production` branch moves to the tag ──▶ Vercel production
```

## Versions

We use [semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

| Commit starts with | Example | Next version |
|---|---|---|
| `fix:` | `fix: quest checker ignores BOM` | 1.4.0 → 1.4.**1** |
| `feat:` | `feat: campaign countdown` | 1.4.1 → 1.**5**.0 |
| `feat!:` or a `BREAKING CHANGE:` footer | `feat!: new XP formula` | 1.5.0 → **2**.0.0 |
| `chore:`, `docs:`, `test:`, `ci:`, `refactor:`, `build:` | `docs: fix typo` | no release on their own |

Only `feat`, `fix`, `perf`, `revert` and `security` appear in the changelog. Write
commit subjects for students and admins to read: they become the release notes.
Don't put internal labels such as "phase 3" in them.

Because PRs are merged with merge commits, **every commit on a branch** counts, not
the PR title. Use `git commit --amend` or an interactive rebase to tidy commit
messages before merging.

## Shipping a release

1. Merge feature PRs into `main` as usual. Each merge deploys the **staging** site
   (Vercel's preview of the `main` branch) and updates the open release PR.
2. Check the change on staging.
3. Open the **`chore: release x.y.z`** PR. Its diff shows the new version and the
   changelog entry. Edit the PR if the notes need wording changes.
4. Merge it. The **Release** workflow then:
   - tags `vX.Y.Z` and publishes a GitHub Release with the notes,
   - re-runs the build, unit tests and rules tests on the tagged commit,
   - moves the `production` branch to the tag, and Vercel deploys it.
5. If the release changed `firestore.rules` or `firestore.indexes.json`, deploy them:
   ```
   npx firebase-tools deploy --only firestore:rules,firestore:indexes
   ```
   Run any one-off scripts named in the release notes, with `--dry-run` first.

The version is shown in the account menu, the landing page footer, `/stats` and
`/api/docs`, and links to that version's release notes.

## Rolling back

Actions → **Ship a version to production** → Run workflow → enter an earlier tag
(for example `v1.3.2`). `production` moves back to that release and Vercel
redeploys it. Then fix forward with a `fix:` commit and a new release.

Data changes (Firestore rules, scripts) are not rolled back by this. Check the
release notes and revert those by hand if needed.

## Hotfixes

Fix on a branch, merge to `main` with a `fix:` commit, then merge the release PR
straight away. It will be a patch release.

## Forcing a version number

Add a `Release-As: 2.0.0` footer to a commit on `main` (body of the commit
message, last paragraph). The next release PR will use that number.

## One-time setup (already done for this repo unless noted)

- **GitHub → Settings → Actions → General → Workflow permissions:** "Read and write
  permissions" and **"Allow GitHub Actions to create and approve pull requests"**
  must be on, or release-please can't open its PR.
- **Vercel → Project → Settings → Git → Production Branch:** `production`.
  From then on, pushes to `main` create preview deployments (staging) instead of
  going live.
- **Vercel → Environment Variables:** variables the app needs must be enabled for
  **Preview** as well as Production, or staging won't work. Keep
  `DISCORD_WEBHOOK_URL` and `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` **Production only**,
  so testing on staging doesn't post to the real Discord.
- **Recommended: GitHub → Settings → Branches:** protect `main` (require a PR and
  the CI check) and `production` (only GitHub Actions may push).
- **Optional: GitHub → Settings → Environments → production:** add yourself as a
  required reviewer so every production ship waits for a click.

Note: the release PR is opened by GitHub Actions, so CI doesn't run on it
automatically. That's fine (it only changes the version and changelog); the
Release workflow runs the full checks on the tag before shipping.
