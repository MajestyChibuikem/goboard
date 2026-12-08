// Preset reasons an admin can pick when rejecting a project. Each links to the docs
// section that explains the requirement, so the student knows what to fix.

export interface RejectionReasonPreset {
  code: string;
  label: string;
  message: string;
  docsAnchor: string;
}

export const PROJECT_REJECTION_REASONS: RejectionReasonPreset[] = [
  {
    code: 'repo_unreachable',
    label: 'Repo private, broken or empty',
    message: 'The GitHub repository is private, unreachable, or has no real source files yet.',
    docsAnchor: 'projects-rejection',
  },
  {
    code: 'not_original',
    label: 'Not original work',
    message: 'The repository looks like someone else’s work or an uncredited fork without substantial original commits.',
    docsAnchor: 'projects-rejection',
  },
  {
    code: 'weak_description',
    label: 'Placeholder description',
    message: 'The title or description is a placeholder. Explain what the project does, who it is for, and how it works.',
    docsAnchor: 'projects-walkthrough',
  },
  {
    code: 'secrets_or_content',
    label: 'Exposed secrets / inappropriate',
    message: 'The project contains committed secrets (API keys, passwords) or inappropriate content.',
    docsAnchor: 'projects-rejection',
  },
  {
    code: 'duplicate',
    label: 'Duplicate submission',
    message: 'This project was already submitted. Post an update on the existing project instead.',
    docsAnchor: 'projects-rejection',
  },
  {
    code: 'other',
    label: 'Other',
    message: '',
    docsAnchor: 'projects-rejection',
  },
];

export function getRejectionPreset(code?: string | null): RejectionReasonPreset | undefined {
  return PROJECT_REJECTION_REASONS.find((r) => r.code === code);
}

/** Docs link for a rejection code, falling back to the general rejection section. */
export function getRejectionDocsPath(code?: string | null): string {
  return `/docs#${getRejectionPreset(code)?.docsAnchor || 'projects-rejection'}`;
}
