import React from 'react';
import { CodeSnippet } from '../DocsBlocks';

/** The "technical" chapter of the docs (moved out of DocsPage.tsx unchanged). */
export function TechnicalChapter() {
  return (
    <>
      <p>
        GoBoard is a modern full-stack TypeScript application built for fast page loads on campus connections and strict data integrity.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4 text-xs">
        {[
          ['Frontend', 'React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion'],
          ['Authentication', 'Firebase Auth (Google OAuth, GitHub OAuth, Email/Password)'],
          ['Database', 'Cloud Firestore with declarative security rules (firestore.rules)'],
          ['Serverless API', 'Vercel Serverless Functions (/api/xp-event, /api/quest-check, /api/insight)'],
          ['AI & Media', 'Groq (default) or Google Gemini via @google/genai & Cloudinary unsigned image uploads'],
          ['External APIs', 'GitHub REST v3 & GraphQL v4 APIs'],
        ].map(([layer, tech]) => (
          <div
            key={layer}
            className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40"
          >
            <div className="font-mono text-[11px] font-bold uppercase text-neutral-400 mb-1">
              {layer}
            </div>
            <div className="font-medium text-neutral-800 dark:text-neutral-200">{tech}</div>
          </div>
        ))}
      </div>

      <div id="tech-architecture" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          System Architecture
        </h3>
        <CodeSnippet
          title="GoBoard Request & Data Flow"
          language="text"
          code={`┌─────────────────────────────────────────────────────────────────────────┐
│                    React 19 + TypeScript SPA (Vite)                     │
│  Pages: HomePage · ProjectPage · LitClubPage · ProfilePage · DocsPage   │
└───────────────┬───────────────────────────┬─────────────────────────────┘
                │                           │
   Real-time Listeners & Tx     Bearer ID Token (HTTPS POST)
                │                           │
                ▼                           ▼
┌───────────────────────────────┐ ┌───────────────────────────────────────┐
│   Cloud Firestore & Auth      │ │      Vercel Serverless Functions      │
│ • /users/{uid} (+subcols)     │ │ • /api/xp-event   (Admin SDK Ledger)  │
│ • /projects/{projectId}       │ │ • /api/quest-check (GitHub Grader)    │
│ • /writings/{writingId}       │ │ • /api/insight    (AI: Groq/Gemini)   │
│ • /campaignSubmissions/{id}   │ └─────────────────┬─────────────────────┘
│ • /xpLedger/{ledgerId}        │                   │
│ • /payouts/{payoutId}         │                   ▼
└───────────────────────────────┘ ┌───────────────────────────────────────┐
                                  │   GitHub REST / GraphQL & Gemini API  │
                                  └───────────────────────────────────────┘`}
        />
      </div>

      <div id="tech-collections" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Core Firestore Collections
        </h3>
        <ul className="list-disc list-inside space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
          <li>
            <code className="font-mono">/users/&#123;userId&#125;</code> — Student profile, <code className="font-mono">xp</code>, <code className="font-mono">seasonXp</code>, <code className="font-mono">goCoins</code>, <code className="font-mono">verificationStatus</code>, <code className="font-mono">githubProfile</code>, <code className="font-mono">completedQuests</code>, <code className="font-mono">xpLedgerIds</code>, plus <code className="font-mono">/notifications</code> and <code className="font-mono">/favorites</code> subcollections.
          </li>
          <li>
            <code className="font-mono">/projects/&#123;projectId&#125;</code> — Project metadata, <code className="font-mono">repoUrl</code>, <code className="font-mono">approvalStatus</code>, <code className="font-mono">openToContributions</code>, <code className="font-mono">contributionAreas</code>, <code className="font-mono">githubMeta</code>, <code className="font-mono">updates</code>, and <code className="font-mono">comments</code>.
          </li>
          <li>
            <code className="font-mono">/writings/&#123;writingId&#125;</code> — Lit Club submissions (<code className="font-mono">short-story</code>, <code className="font-mono">poem</code>, <code className="font-mono">essay</code>) and comments.
          </li>
          <li>
            <code className="font-mono">/campaignSubmissions/&#123;submissionId&#125;</code> — Campaign entries, <code className="font-mono">repoUrl</code>, <code className="font-mono">figmaUrl</code>, <code className="font-mono">teamSize</code>, <code className="font-mono">memberUids</code>, and <code className="font-mono">votedUserIds</code>.
          </li>
          <li>
            <code className="font-mono">/xpLedger/&#123;ledgerId&#125;</code> &amp; <code className="font-mono">/xpDaily/&#123;dailyId&#125;</code> — Idempotent XP audit records and daily cap trackers.
          </li>
          <li>
            <code className="font-mono">/votes/&#123;voteId&#125;</code>, <code className="font-mono">/litVotes/&#123;voteId&#125;</code>, <code className="font-mono">/payouts/&#123;payoutId&#125;</code>, and <code className="font-mono">/settings/&#123;docId&#125;</code>.
          </li>
        </ul>
      </div>

      <div id="tech-setup" className="space-y-2 pt-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
          Local Development Setup
        </h3>
        <CodeSnippet
          title="Clone, Configure & Run Locally"
          code={`# 1. Clone the repository and install dependencies
git clone https://github.com/MajestyChibuikem/goboard.git
cd goboard
npm install

# 2. Create .env.local with required environment variable names (never commit values):
# VITE_FIREBASE_API_KEY
# VITE_FIREBASE_AUTH_DOMAIN
# VITE_FIREBASE_PROJECT_ID
# VITE_FIREBASE_STORAGE_BUCKET
# VITE_FIREBASE_MESSAGING_SENDER_ID
# VITE_FIREBASE_APP_ID
# VITE_CLOUDINARY_CLOUD_NAME
# VITE_CLOUDINARY_UPLOAD_PRESET
# GROQ_API_KEY (Gemini only if AI_PROVIDER=gemini is set too)
# FIREBASE_SERVICE_ACCOUNT_KEY

# 3. Start the Vite dev server and type-check build
npm run dev
npm run build`}
        />
      </div>
    </>
  );
}
