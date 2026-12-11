// GitHub API addresses for a project's Build Journey. Shared by the app (which fetches
// them) and api/render.ts (which tells the browser to start those exact requests while
// the app is still loading), so the two always match. Must not import other files.

export const GITHUB_API_BASE = 'https://api.github.com';

/** Commits shown in the Build Journey: the app asks for 30 per page. */
export const TIMELINE_COMMITS_PER_PAGE = 30;

const repoPath = (owner: string, repo: string) => `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

export function repoCommitsUrl(owner: string, repo: string, page: number, perPage: number): string {
  return `${repoPath(owner, repo)}/commits?per_page=${perPage}&page=${page}`;
}

export function repoPullsUrl(owner: string, repo: string): string {
  return `${repoPath(owner, repo)}/pulls?state=all&sort=created&direction=desc&per_page=10`;
}
