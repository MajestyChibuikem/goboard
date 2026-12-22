// Storage for a project's "At a glance" summary (issue #98, part 3).
//
// projectGlance/{projectId} holds one summary per project, for the version in
// `contentHash` (the same hash as the moderation report and the student's feedback,
// so an edit gets a new summary). Only the server writes it.

import { buildGlancePrompt, parseGlanceResponse, toProjectGlance, GLANCE_SCHEMA, type ProjectGlance } from '../../shared/projectGlance.js';
import { generateStructuredJson, type AiProviderConfig } from './aiProvider.js';
import { parseRepo } from './commitDigest.js';
import { fetchServerRepoContext } from './githubServer.js';
import { moderationContentHash } from './moderation.js';

const COLLECTION = 'projectGlance';

export async function readSavedGlance(db: FirebaseFirestore.Firestore, projectId: string): Promise<ProjectGlance | null> {
  try {
    const snap = await db.collection(COLLECTION).doc(projectId).get();
    return snap.exists ? toProjectGlance(snap.data()) : null;
  } catch (err) {
    console.warn('[glance] could not read the saved summary:', err);
    return null;
  }
}

/** Returns false if the save failed; the caller still has the summary to send back. */
export async function saveGlance(db: FirebaseFirestore.Firestore, projectId: string, glance: ProjectGlance): Promise<boolean> {
  try {
    await db.collection(COLLECTION).doc(projectId).set({ ...glance });
    return true;
  } catch (err) {
    console.error('[glance] could not save the summary:', err);
    return false;
  }
}

/**
 * Writes a new summary for a project and saves it. Used by the API (a signed-in
 * visitor opening a project) and by scripts/backfill-glance.ts, so both write the
 * same thing. Throws if the model fails or returns something unusable. A failed
 * save only logs: `saved` is false and the caller still has the summary.
 */
export async function createGlance(
  db: FirebaseFirestore.Firestore,
  projectId: string,
  project: Record<string, any>,
  provider: AiProviderConfig,
): Promise<{ glance: ProjectGlance; saved: boolean }> {
  // The README says what the project does and how it's built. Never throws.
  const repo = parseRepo(project.repoUrl);
  let readme: string | null = null;
  let repoDescription: string | null = null;
  if (repo) {
    const context = await fetchServerRepoContext(repo.owner, repo.repo);
    readme = context.readme;
    repoDescription = context.description;
  }

  const text = await generateStructuredJson({
    prompt: buildGlancePrompt({
      title: project.title,
      description: project.description,
      techStack: project.techStack,
      category: project.category,
      repoDescription,
      readme,
    }),
    jsonSchema: GLANCE_SCHEMA,
    maxOutputTokens: 1024,
  });
  const parsed = parseGlanceResponse(text);
  if (!parsed) throw new Error('model returned an unusable payload');

  const glance: ProjectGlance = {
    ...parsed,
    contentHash: moderationContentHash(project),
    model: provider.model,
    provider: provider.name,
    generatedAt: new Date().toISOString(),
  };
  const saved = await saveGlance(db, projectId, glance);
  return { glance, saved };
}
