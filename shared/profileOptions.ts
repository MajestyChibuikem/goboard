export const ACADEMIC_LEVELS: string[] = [
  '100 Level',
  '200 Level',
  '300 Level',
  '400 Level',
  '500 Level',
];

export type AcademicLevel = string;

/**
 * Maps the many ways people typed their level ("100L", "100 level", "Year 1", "100")
 * onto ACADEMIC_LEVELS. Returns null when it can't tell.
 */
export function normalizeAcademicLevel(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  const exact = ACADEMIC_LEVELS.find((l) => l.toLowerCase() === s);
  if (exact) return exact;
  const hundreds = s.match(/\b([1-5])00\s*(?:l|lvl|level)?\b/);
  if (hundreds) return `${hundreds[1]}00 Level`;
  const year = s.match(/\b(?:year|yr)\s*([1-5])\b|\b([1-5])(?:st|nd|rd|th)\s*year\b/);
  if (year) return `${year[1] || year[2]}00 Level`;
  return null;
}

export const DEPARTMENT_SUGGESTIONS = [
  'Computer Science',
  'Software Engineering',
  'Cybersecurity',
  'Information Technology',
  'Data Science & AI',
  'Computer Engineering',
  'Electrical & Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Biomedical Engineering',
  'Economics',
  'Accounting',
  'Business Administration',
  'Mass Communication',
  'Law',
  'Medicine & Surgery',
  'Nursing Science',
  'Medical Laboratory Science',
  'Pharmacy',
  'Architecture',
] as const;

export const INTEREST_OPTIONS = [
  {
    id: 'build',
    label: 'Build & Showcase Projects',
    description: 'Share your web apps, mobile apps, AI tools, and hardware builds with students and faculty.',
  },
  {
    id: 'write',
    label: 'Write & Publish on Lit Club',
    description: 'Publish essays, dev stories, case studies, and creative tech writings.',
  },
  {
    id: 'collaborate',
    label: 'Collaborate & Open-Source',
    description: 'Find student-led open-source repos, push pull requests, and earn contributor badges.',
  },
  {
    id: 'explore',
    label: 'Explore, Vote & Review',
    description: 'Discover what campus peers are building, test live demos, and upvote the best innovations.',
  },
] as const;
