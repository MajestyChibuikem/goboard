# Changelog

All notable changes to GoBoard are listed here. New entries are added automatically
by release-please from commit messages (see [RELEASING.md](RELEASING.md)).

## Before 1.0.0

The work that came before versioned releases, merged to `main` in December 2026:

- **Security:** server-authoritative XP through an idempotent ledger, fail-closed auth with ID tokens verified on the server, private profile fields moved out of public documents, tightened Firestore rules, and quests graded against the GitHub account linked through OAuth.
- **Bug fixes:** favicon and loading screen, more lenient quest grading, rejection reasons with resubmission, tech stack that follows the repo, full commit history, a faster submit modal, and a public `/stats` page.
- **Public identity:** permanent handles, public profile pages at `/u/:handle` with PDF export, and server-rendered pages for search engines, link previews and AI agents.
- **Leaderboards and badges:** per-level and global leaderboards (season and all-time), ten achievement badges including the Pioneer race, and star/watch side quests.
- **Campaigns and visit stats:** an admin campaign editor (brief, rubric, rewards, dates, rules, preview, lifecycle, deletion) and GoBoard's own privacy-respecting visit counter on `/stats`.
- **Community:** the home feed follows the Level/Global toggle, "Request to collaborate" on open projects, a Discord bridge for approvals, quests, badges and campaign news, and a QR code on printed profiles.
