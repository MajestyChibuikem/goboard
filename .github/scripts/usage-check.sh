#!/usr/bin/env bash
# Run by .github/workflows/usage-check.yml. Comments on issue $ISSUE when the number
# of approved projects passes 150, 300 or 600, once per milestone.
#
# Local dry run (prints instead of posting):
#   DRY_RUN=1 ISSUE=64 GH_REPO=owner/repo SITE_URL=https://goboard-psi.vercel.app bash .github/scripts/usage-check.sh
# APPROVED=<n> skips the stats request, to try a given project count.
set -euo pipefail

if [ "$(gh issue view "$ISSUE" --repo "$GH_REPO" --json state -q .state)" != "OPEN" ]; then
  echo "Issue #$ISSUE is closed: nothing to check."
  exit 0
fi

approved="${APPROVED:-$(curl --fail-with-body -sS --max-time 60 "$SITE_URL/api/stats" | jq -r '.approvedProjects')}"
if ! [[ "$approved" =~ ^[0-9]+$ ]]; then
  echo "::error::Couldn't read approvedProjects from $SITE_URL/api/stats (got: $approved)"
  exit 1
fi
echo "Approved projects: $approved"

# Visits a day that would use Firestore's whole free allowance at this project count.
visits_at_limit=$(( 50000 / (approved > 0 ? approved : 1) ))

posted=$(gh api "repos/$GH_REPO/issues/$ISSUE/comments" --paginate --jq '.[].body')

for milestone in 600 300 150; do
  if [ "$approved" -lt "$milestone" ]; then continue; fi
  marker="<!-- usage-check:$milestone -->"
  if grep -qF -- "$marker" <<<"$posted"; then
    echo "Milestone $milestone already posted."
    exit 0
  fi
  body="$marker
**Usage check: $approved approved projects** (milestone: $milestone)

Each visit to the browse page reads every approved project, so at this size about **$visits_at_limit visits a day** would use Firestore's whole free allowance of 50,000 reads.

Check **Firestore → Usage** in the Firebase console. If daily reads are above about half the limit, it's time to load projects a page at a time (see the plan in this issue).

_Posted by the weekly usage check (\`.github/workflows/usage-check.yml\`)._"
  if [ -n "${DRY_RUN:-}" ]; then
    echo "--- would post on #$ISSUE ---"; echo "$body"
  else
    gh issue comment "$ISSUE" --repo "$GH_REPO" --body "$body"
    echo "Posted milestone $milestone."
  fi
  exit 0
done
echo "Below the first milestone (150): nothing to post."
