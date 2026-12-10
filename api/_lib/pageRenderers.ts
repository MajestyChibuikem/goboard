import { escapeHtml as e, excerpt, type RenderedPage } from './renderShell.js';

// Builds the server-rendered version of public pages from already-public data.
// Never pass private fields (email, bank details, ID cards) into these.

export interface ProfileData {
  uid: string;
  handle?: string | null;
  displayName?: string;
  photoURL?: string | null;
  bio?: string;
  department?: string;
  academicLevel?: string;
  xp?: number;
  rank?: string;
  githubUsername?: string | null;
  completedQuestTitles?: string[];
  badgeNames?: string[];
}

export interface ProjectData {
  id: string;
  slug?: string;
  title?: string;
  description?: string;
  category?: string;
  techStack?: string[];
  repoUrl?: string;
  demoUrl?: string;
  websiteUrl?: string;
  imageUrl?: string;
  likes?: number;
  datePosted?: string | null;
  authorUid?: string;
  displayName?: string;
  status?: string;
}

export interface WritingData {
  id: string;
  title?: string;
  body?: string;
  genre?: string;
  likes?: number;
  datePosted?: string | null;
  authorUid?: string;
  displayName?: string;
}

export interface AuthorRef {
  uid: string;
  handle?: string | null;
  displayName?: string;
}

const SITE = 'GoBoard';
const ORG = { '@type': 'CollegeOrUniversity', name: 'Godfrey Okoye University', address: 'Enugu, Nigeria' };

const profileUrl = (origin: string, a: { uid: string; handle?: string | null }) =>
  `${origin}/u/${encodeURIComponent(a.handle || a.uid)}`;
const projectUrl = (origin: string, p: ProjectData) => `${origin}/project/${encodeURIComponent(p.slug || p.id)}`;
const writingUrl = (origin: string, w: WritingData) => `${origin}/writing/${encodeURIComponent(w.id)}`;

/** Only http(s) links are rendered as hrefs. */
function safeUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function nav(origin: string): string {
  return `<nav><a href="${e(origin)}/browse">Projects</a> · <a href="${e(origin)}/lit-club">Lit Club</a> · <a href="${e(origin)}/docs">Docs</a></nav>`;
}

function projectListItem(origin: string, p: ProjectData, withAuthor = false): string {
  const bits = [p.category, (p.techStack || []).slice(0, 6).join(', ')].filter(Boolean).join(' · ');
  return `<li><a href="${e(projectUrl(origin, p))}">${e(p.title || 'Untitled project')}</a>${
    withAuthor && p.displayName ? ` by ${e(p.displayName)}` : ''
  }${bits ? ` (${e(bits)})` : ''}${p.description ? `: ${e(excerpt(p.description, 160))}` : ''}</li>`;
}

export function renderProfilePage(
  origin: string,
  profile: ProfileData,
  projects: ProjectData[],
  writings: WritingData[]
): RenderedPage {
  const name = profile.displayName || 'Student';
  const url = profileUrl(origin, profile);
  const school = [profile.department, profile.academicLevel].filter(Boolean).join(', ');
  const description =
    profile.bio ||
    `${name}${school ? ` (${school})` : ''} on GoBoard: ${projects.length} project${projects.length === 1 ? '' : 's'}${
      profile.xp ? `, ${profile.xp.toLocaleString('en-US')} XP` : ''
    }.`;
  const github = profile.githubUsername ? `https://github.com/${profile.githubUsername}` : null;

  const body = `<main>
${nav(origin)}
<article>
<h1>${e(name)}${profile.handle ? ` <small>@${e(profile.handle)}</small>` : ''}</h1>
${school ? `<p>${e(school)} · Godfrey Okoye University</p>` : ''}
${profile.bio ? `<p>${e(profile.bio)}</p>` : ''}
<p>Rank: ${e(profile.rank || 'Freshman Coder')} · XP: ${e((profile.xp || 0).toLocaleString('en-US'))}${
    github ? ` · GitHub: <a href="${e(github)}">@${e(profile.githubUsername)}</a>` : ''
  }</p>
<h2>Projects (${projects.length})</h2>
${projects.length ? `<ul>${projects.map((p) => projectListItem(origin, p)).join('')}</ul>` : '<p>No approved projects yet.</p>'}
${
  writings.length
    ? `<h2>Writing (${writings.length})</h2><ul>${writings
        .map((w) => `<li><a href="${e(writingUrl(origin, w))}">${e(w.title || 'Untitled')}</a>${w.genre ? ` (${e(w.genre)})` : ''}</li>`)
        .join('')}</ul>`
    : ''
}
${
  profile.badgeNames?.length
    ? `<h2>Badges</h2><ul>${profile.badgeNames.map((b) => `<li>${e(b)}</li>`).join('')}</ul>`
    : ''
}
${
  profile.completedQuestTitles?.length
    ? `<h2>Quests completed</h2><ul>${profile.completedQuestTitles.map((q) => `<li>${e(q)}</li>`).join('')}</ul>`
    : ''
}
</article>
</main>`;

  return {
    title: `${name}${profile.handle ? ` (@${profile.handle})` : ''} · ${SITE}`,
    description,
    canonical: url,
    image: safeUrl(profile.photoURL),
    ogType: 'profile',
    bodyHtml: body,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url,
      mainEntity: {
        '@type': 'Person',
        name,
        ...(profile.handle && { alternateName: `@${profile.handle}` }),
        ...(profile.bio && { description: profile.bio }),
        ...(safeUrl(profile.photoURL) && { image: safeUrl(profile.photoURL) }),
        url,
        affiliation: ORG,
        ...(github && { sameAs: [github] }),
        ...(projects.length && {
          owns: projects.slice(0, 20).map((p) => ({
            '@type': 'SoftwareSourceCode',
            name: p.title,
            url: projectUrl(origin, p),
          })),
        }),
      },
    },
  };
}

export function renderProjectPage(origin: string, p: ProjectData, author: AuthorRef | null): RenderedPage {
  const url = projectUrl(origin, p);
  const authorName = author?.displayName || p.displayName || 'A GoBoard student';
  const authorLink = author ? profileUrl(origin, author) : null;
  const repo = safeUrl(p.repoUrl);
  const demo = safeUrl(p.demoUrl) || safeUrl(p.websiteUrl);
  const tech = (p.techStack || []).filter(Boolean);

  const body = `<main>
${nav(origin)}
<article>
<h1>${e(p.title || 'Untitled project')}</h1>
<p>By ${authorLink ? `<a href="${e(authorLink)}">${e(authorName)}</a>` : e(authorName)}${p.category ? ` · ${e(p.category)}` : ''}${
    p.status ? ` · ${e(p.status)}` : ''
  }${typeof p.likes === 'number' ? ` · ${p.likes} upvote${p.likes === 1 ? '' : 's'}` : ''}</p>
${p.description ? `<div>${e(p.description).replace(/\n/g, '<br />')}</div>` : ''}
${tech.length ? `<p>Tech stack: ${e(tech.join(', '))}</p>` : ''}
<ul>
${repo ? `<li>Source code: <a href="${e(repo)}">${e(repo)}</a></li>` : ''}
${demo ? `<li>Live demo: <a href="${e(demo)}">${e(demo)}</a></li>` : ''}
</ul>
</article>
</main>`;

  return {
    title: `${p.title || 'Project'} by ${authorName} · ${SITE}`,
    description: p.description || `${p.title} — a student project on GoBoard.`,
    canonical: url,
    image: safeUrl(p.imageUrl),
    ogType: 'article',
    bodyHtml: body,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: p.title,
      url,
      ...(p.description && { description: excerpt(p.description, 500) }),
      ...(repo && { codeRepository: repo }),
      ...(tech.length && { programmingLanguage: tech }),
      ...(safeUrl(p.imageUrl) && { image: safeUrl(p.imageUrl) }),
      ...(p.datePosted && { dateCreated: p.datePosted }),
      author: { '@type': 'Person', name: authorName, ...(authorLink && { url: authorLink }), affiliation: ORG },
    },
  };
}

export function renderWritingPage(origin: string, w: WritingData, author: AuthorRef | null): RenderedPage {
  const url = writingUrl(origin, w);
  const authorName = author?.displayName || w.displayName || 'A GoBoard student';
  const authorLink = author ? profileUrl(origin, author) : null;
  const paragraphs = String(w.body || '')
    .split(/\n{2,}/)
    .map((para) => `<p>${e(para).replace(/\n/g, '<br />')}</p>`)
    .join('\n');

  return {
    title: `${w.title || 'Writing'} by ${authorName} · ${SITE} Lit Club`,
    description: excerpt(w.body, 200) || `${w.title} on GoBoard Lit Club.`,
    canonical: url,
    ogType: 'article',
    bodyHtml: `<main>
${nav(origin)}
<article>
<h1>${e(w.title || 'Untitled')}</h1>
<p>By ${authorLink ? `<a href="${e(authorLink)}">${e(authorName)}</a>` : e(authorName)}${w.genre ? ` · ${e(w.genre)}` : ''}</p>
${paragraphs}
</article>
</main>`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: w.title,
      headline: w.title,
      url,
      ...(w.genre && { genre: w.genre }),
      ...(w.datePosted && { datePublished: w.datePosted }),
      author: { '@type': 'Person', name: authorName, ...(authorLink && { url: authorLink }) },
    },
  };
}

export function renderBrowsePage(origin: string, projects: ProjectData[]): RenderedPage {
  return {
    title: `Student projects · ${SITE}`,
    description: 'Software projects built by students at Godfrey Okoye University: web apps, mobile apps, AI, games and more.',
    canonical: `${origin}/browse`,
    bodyHtml: `<main>
${nav(origin)}
<h1>Student projects on GoBoard</h1>
<ul>${projects.map((p) => projectListItem(origin, p, true)).join('')}</ul>
</main>`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Student projects on GoBoard',
      url: `${origin}/browse`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: projects.slice(0, 50).map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: projectUrl(origin, p),
          name: p.title,
        })),
      },
    },
  };
}

export function renderLitClubPage(origin: string, writings: WritingData[]): RenderedPage {
  return {
    title: `Lit Club · ${SITE}`,
    description: 'Short stories, poems and essays by students at Godfrey Okoye University.',
    canonical: `${origin}/lit-club`,
    bodyHtml: `<main>
${nav(origin)}
<h1>GoBoard Lit Club</h1>
<ul>${writings
      .map(
        (w) =>
          `<li><a href="${e(writingUrl(origin, w))}">${e(w.title || 'Untitled')}</a>${w.displayName ? ` by ${e(w.displayName)}` : ''}${
            w.genre ? ` (${e(w.genre)})` : ''
          }</li>`
      )
      .join('')}</ul>
</main>`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'GoBoard Lit Club',
      url: `${origin}/lit-club`,
    },
  };
}

/** Lit Club before launch (LIT_CLUB_LIVE is false): no writing content, kept out of search. */
export function renderLitClubComingSoonPage(origin: string): RenderedPage {
  return {
    title: `Lit Club (coming soon) · ${SITE}`,
    description: 'Lit Club, a home for short stories, poems and essays by GoBoard students, is coming soon.',
    canonical: `${origin}/lit-club`,
    bodyHtml: `<main>
${nav(origin)}
<h1>Lit Club is coming soon</h1>
<p>A home for short stories, poems and essays by GoBoard students. Keep an eye on announcements for the launch.</p>
</main>`,
    jsonLd: null,
    noindex: true,
  };
}

/** For anything we can't (or mustn't) pre-render: the app still loads normally. */
export function renderFallbackPage(origin: string, path: string): RenderedPage {
  return {
    title: 'GoBoard | GoUni Student Showcase',
    description:
      'Discover, showcase, and celebrate student engineering projects, literature, and tech innovations at Godfrey Okoye University.',
    canonical: `${origin}${path}`,
    noindex: true,
    bodyHtml: '',
  };
}
