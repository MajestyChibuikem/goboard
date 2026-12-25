<div align="center">
  <img src="public/logo.png" alt="GoBoard logo" width="96" height="96" />

  # GoBoard

  **A public showcase of student software projects at Godfrey Okoye University (GoUni), Enugu, with quests, XP and campus campaigns that reward real work on GitHub.**

  [**goboard-psi.vercel.app**](https://goboard-psi.vercel.app) · [Docs](https://goboard-psi.vercel.app/docs) · [Platform stats](https://goboard-psi.vercel.app/stats)

  [![React](https://img.shields.io/badge/React_19-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev)
  [![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
  [![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-ffca28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com)
  [![Vercel](https://img.shields.io/badge/Vercel-functions-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com)
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

  <br />
  <img width="1100" alt="The GoBoard project feed" src="public/discover.webp" />
</div>

---

## Contents

- [What GoBoard is](#what-goboard-is)
- [Features](#features)
- [How it's built](#how-its-built)
- [Fair play and security](#fair-play-and-security)
- [Running it locally](#running-it-locally)
- [Tests](#tests)
- [Deploying](#deploying)
- [Project layout](#project-layout)
- [Contributing](#contributing)
- [License](#license)

---

## What GoBoard is

Coursework and side projects usually end up forgotten on a laptop after grading. GoBoard gives GoUni students a public, verifiable portfolio instead:

- **Every project is backed by a real, public GitHub repository**, so what's shown is what was built.
- **Students earn XP and ranks** for shipping projects, passing Git and terminal quests, and getting upvotes from classmates.
- **Campaigns** point student talent at real campus needs, with judging and prizes.
- **Lecturers** can see the commit history and who wrote what on any project, which is useful for group work and final-year projects.

The [in-app docs](https://goboard-psi.vercel.app/docs) are the full guide for students, lecturers and admins. This README is for people working on the code.

---

## Features

### Projects
- **Submit from GitHub:** pick a public repo and GoBoard fills in the README summary, the tech stack and any live demo link.
- **Draft with AI:** writes a first description from the repo's README for the student to edit.
- **Admin review:** every project is checked before it appears. Rejections give a reason the student can act on.
- **Project pages:**
  - the description and screenshots
  - contributors matched to GoBoard profiles
  - a **Build Journey** that mixes the author's milestone posts with live GitHub commits
  - a stage bar: Idea → Building → Beta → Launched
  - upvotes, threaded comments with @mentions, and GitHub stars
- **AI on project pages:** a neutral "At a glance" summary for everyone, private feedback that only the author and admins see, and a moderation report for admins. All three are written when a project is submitted or edited, and saved.
- **Feed:** filter by category or "Open to PRs", and sort by new, top or most discussed. Search sits in the header.
- **Open source on campus:** authors can mark a project as open to contributions and say what help they need, for example frontend, backend, UI/UX or docs.

### Students
- **Profiles at `/u/<handle>`:** rank, XP, badges, department and level, GitHub activity, pinned repos and projects. Each student claims a unique handle.
- **Student ID verification:** an admin checks an uploaded ID card, and verified students get a badge.
- **XP and ranks:** XP comes from approved projects, quests, upvotes, comments and coding streaks. Ranks go from Freshman Coder to Hall of Fame. See [XP, Ranks and the XP Ledger](https://goboard-psi.vercel.app/docs) for the values.
- **Badges:** for example Pioneer, Shipper, Quest Master, On Fire, Contributor and Campaign Winner.
- **Leaderboard:** two views, top XP and the most active GitHub builders over the last 30 days.
- **Notifications** for comments, replies, @mentions, project approvals and rejections, ID verification, pull requests, collaboration requests and payouts.
- **GoCoins wallet:** students earn GoCoins from bounties, such as 500 GoCoins for each approved past exam paper they upload, and from campaign prizes. Verified students with saved bank details are paid by bank transfer on Payday.

### Quests
Automatically graded GitHub tasks:
- **Baby Steps:** create a repo with a README.
- **0x00. Shell Basics:** write small Bash scripts.
- **Side quests:** Stargazer and Watcher.

The server reads the student's repo through the GitHub API, checks it, and awards the XP itself.

### Campaigns
Time-boxed campus challenges, such as **The GoUni Prayer Book Redesign**:
- solo, duo or team entries. Teams need a designer and a front-end developer; students invite each other and choose whether to accept, until a deadline, and then admins pair up the rest
- an optional qualifier for team campaigns: students send a small task, an admin passes it or asks for changes, and everyone who passes competes
- a GitHub repo and a design link, plus the working app and a limited list of changes when the campaign asks for them
- admin review
- community voting, where students can't vote for their own entry
- a judging rubric: admins score each entry against it, and each team sees its own scores and comments when the campaign ends

Admins create campaigns in the app, starting from a preset: **Redesign an existing app**, **Design only** or **Build from scratch**. Campaigns usually unlock at 100 XP.

### Admins
- The admin page has a tab for each review queue: projects, campaign entries, exam papers, ID verification, Payday payouts and (when Lit Club is on) writing.
- An **XP History** tab audits and repairs students whose XP is out of sync, and an **Analytics** tab shows sign-ups, activity and visit numbers.
- Admins are set with `scripts/set-admin.ts` (see [Deploying](#deploying)).

### Around the site
- **Link previews:** project, profile and writing links get server-rendered pages, so they preview properly on WhatsApp, X and LinkedIn.
- **Discord:** approved projects, updates and campaign news are posted to the GoUni Discord. A commit digest runs every two hours.
- **Public stats** at [`/stats`](https://goboard-psi.vercel.app/stats).
- **Lit Club** (creative writing) is built but switched off for now: `LIT_CLUB_LIVE` in `shared/featureFlags.ts`. `/lit-club` shows a "coming soon" page.

---

## How it's built

| Part | Technology |
|---|---|
| App | React 19, TypeScript, React Router 7, Vite 6 |
| Styling and motion | Tailwind CSS 4, Framer Motion (`LazyMotion`), Lucide icons |
| Data and sign-in | Firebase Authentication (Google and GitHub) and Cloud Firestore |
| Server | Vercel serverless functions in `api/` (Node 22), with Firebase Admin |
| AI | [Groq](https://groq.com) (`openai/gpt-oss-120b` by default). Gemini is supported only if chosen explicitly. |
| Images | Cloudinary (unsigned uploads) |
| Tests | Vitest, plus the Firestore emulator for security-rule and end-to-end tests |

A few design choices worth knowing before changing things:

- **The server decides XP and money.** The browser asks `api/xp-event.ts` for XP. The server checks the request and records it in a ledger (`api/_lib/ledger.ts`) that counts each event only once. The Firestore rules stop the browser from changing XP or GoCoins itself.
- **Firestore loads after the first screen.** To keep the first download small, the database code loads in the background:
  - `services/firestoreService.ts` is a thin wrapper.
  - The real code is in `services/firestore/`, loaded by `services/dataLoader.ts`.
  - Never import `firebase/firestore` or `services/firestore/*` directly from pages or components. `tests/unit/firestoreDeferred.test.ts` checks this.
- **GitHub requests go through the server.** `api/github.ts` relays read-only GitHub calls with the site's token and caches them, so visitors aren't limited to GitHub's 60 requests an hour.
- **Vercel's free plan allows 12 functions.** Related endpoints share one function, for example `api/site.ts` and `api/names.ts`. `tests/unit/apiRoutes.test.ts` checks the count, so add new endpoints to an existing function where possible.

---

## Fair play and security

- **One vote per student per project.** Authors and their teammates can't vote on their own work.
- **New accounts don't count straight away.** Accounts under 7 days old can't give XP to others through votes or comments, which stops throwaway-account farming.
- **XP has limits:** 200 XP a day from non-approval actions, and 25 a day from commenting.
- **Admin rights come from a Firebase custom claim** (`admin: true`), which the server and the security rules both check.
- **Private details are kept apart from public profiles.** ID cards, bank details and email are in a separate, owner-and-admin-only collection.
- **The server checks every request itself.** Firebase sign-in tokens are verified on the server, and AI endpoints are rate-limited per user.
- **Security rules have their own tests:** `tests/rules/`, run against the Firestore emulator in CI.

---

## Running it locally

**You need:**
- Node.js 22 (`nvm use` reads `.nvmrc`)
- npm
- a Firebase project with Firestore and Authentication (Google and GitHub sign-in enabled)

```bash
git clone https://github.com/MajestyChibuikem/goboard.git
cd goboard
npm install
cp .env.example .env
```

Fill in `.env`. `.env.example` explains each value:

| Variable | Needed for |
|---|---|
| `VITE_FIREBASE_*` | Everything: the Firebase web app config |
| `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET` | Image uploads |
| `GROQ_API_KEY` (optional `GROQ_MODEL`) | AI summaries, feedback, moderation reports and "Draft with AI" |
| `FIREBASE_SERVICE_ACCOUNT` (the service-account JSON) | Server features: XP, quests, AI summaries and reports, handles |
| `GITHUB_TOKEN` | The GitHub relay and quest grading (avoids low rate limits) |
| `DISCORD_*`, `CRON_SECRET` | Discord posts and the commit digest (optional) |

Then start the app:

```bash
npm run dev       # http://localhost:3000
```

The dev server also runs the main API routes: XP, quests, AI (`/api/insight`) and project-name checks. The rest only run on Vercel.

```bash
npm run build     # type-check, then build to dist/
npm run preview   # serve the production build
```

---

## Tests

```bash
npm test             # unit tests
npm run test:rules   # Firestore security rules, against the emulator
npm run test:e2e     # project XP and a whole campaign season, end to end, against the emulator
```

The emulator tests need **Java 21 or newer**. CI (`.github/workflows/ci.yml`) runs the build and all three test suites on every pull request.

---

## Deploying

- **The app and API** deploy to Vercel. Every push to `main` goes to production, and every pull request gets a preview. Set the variables above in Vercel's project settings. Server-only values (`FIREBASE_SERVICE_ACCOUNT`, `GROQ_API_KEY`, `GITHUB_TOKEN`, `DISCORD_*`, `CRON_SECRET`) belong there, never in the browser.
- **Firestore rules and indexes** deploy separately:
  ```bash
  npx -y firebase-tools@15 deploy --only firestore:rules,firestore:indexes
  ```
- **Admins:**
  ```bash
  node --experimental-strip-types scripts/set-admin.ts --key=path/to/key.json <uid or email>
  ```
  Add `--list` to see current admins, or `--remove` to take admin away.
- **"At a glance" for older projects:** summaries are written when a project is submitted or edited, or when someone signed in opens it. To fill in the rest, run with the same AI key as Vercel:
  ```bash
  GROQ_API_KEY=... node scripts/backfill-glance.ts --key=path/to/key.json --dry-run
  ```
  Then run again without `--dry-run`. Projects with an up-to-date summary are skipped, so it's safe to run again.
- **Scheduled jobs** (GitHub Actions):
  - `commit-digest.yml`: posts the commit digest to Discord every two hours.
  - `usage-check.yml`: comments on issue #64 as the number of projects grows.

---

## Project layout

```
api/                 Vercel functions (one file = one function; helpers in api/_lib/)
components/          React components (admin/, profile/ and campaignHub/ hold larger features)
contexts/            Sign-in and profile, theme, cached user lookups
pages/               One file per route; pages/docs/ holds the in-app docs
services/            Browser-side data, GitHub, XP and AI clients
  firestore/         The Firestore code, loaded after the first screen (see above)
shared/              Code used by both the browser and the server: XP rules, quests, badges, handles
scripts/             One-off admin and migration scripts (run with a service-account key)
tests/               unit/, rules/ (security rules) and e2e/
firestore.rules      Security rules         firestore.indexes.json   Query indexes
router.tsx           Routes                 vercel.json              Rewrites and headers
```

---

## Contributing

Pull requests are welcome.

1. Branch from `main`, one change per pull request.
2. Run `npm run build` and `npm test` before opening the pull request.
3. Describe what changed and how you checked it. CI runs every check, including the emulator tests.

Open issues are on the [issue tracker](https://github.com/MajestyChibuikem/goboard/issues).

---

## License

[MIT](LICENSE). Built for the students and faculty of Godfrey Okoye University, Thinkers Corner, Enugu, Nigeria.
