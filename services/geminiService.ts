import { auth } from "./firebase";
import { toModerationReport, type ModerationReport } from "../shared/moderationReport";
import { toStudentFeedback, type StudentFeedback } from "../shared/studentFeedback";
import { toProjectGlance, type ProjectGlance } from "../shared/projectGlance";

/** An AI endpoint failure, with the status the server answered with (0 when it couldn't be reached). */
export class AiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AiRequestError';
    this.status = status;
  }
}

/**
 * POSTs to /api/insight and returns the parsed body, or throws an AiRequestError
 * carrying the server's message. Signed-in users send their ID token; signed-out
 * callers go without one, which the server accepts when it already has a saved
 * answer. Nothing here invents a fallback text: when the AI doesn't answer, the
 * caller is told so and can show the server's "try again" message.
 */
async function postToAi(payload: Record<string, unknown>): Promise<any> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      headers.Authorization = `Bearer ${await currentUser.getIdToken()}`;
    } catch {
      // No fresh token (e.g. offline): send the request without one.
    }
  }

  let response: Response;
  try {
    response = await fetch('/api/insight', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AiRequestError('Could not reach the AI service. Check your connection and try again.', 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new AiRequestError(
      typeof data?.error === 'string' ? data.error : `The AI service did not answer (HTTP ${response.status}).`,
      response.status
    );
  }
  return data;
}

/**
 * The AI insight for a project. Only the project id is sent: the server reads the
 * project itself, reuses a saved insight while the project hasn't changed, and
 * otherwise writes one (which needs a signed-in user).
 */
/**
 * The "At a glance" summary for a project page. The server returns the saved one
 * while the project is unchanged. When it's missing or out of date, a signed-in
 * caller gets a new one written (a signed-out one gets the older one or null).
 */
export async function getProjectGlance(projectId: string): Promise<{ glance: ProjectGlance; stale: boolean } | null> {
  const data = await postToAi({ action: 'glance', projectId });
  const glance = toProjectGlance(data?.glance);
  return glance ? { glance, stale: data?.stale === true } : null;
}

export interface ProjectSummaryDraft {
  /** Short one/two-sentence blurb for cards and the submission form. */
  description: string;
  /** Longer paragraph shown on the public project page. */
  summary: string;
}

/**
 * Ask the server to draft a project description + summary from the repo behind
 * `repoFullName` (e.g. "gouni/shuttle-tracker"). Requires a signed-in user;
 * throws an AiRequestError with a user-presentable message on failure.
 */
export const generateProjectSummary = async (input: {
  repoFullName: string;
  title?: string;
  techStack?: string;
}): Promise<ProjectSummaryDraft> => {
  const data = await postToAi({
    action: 'describe',
    repoFullName: input.repoFullName,
    title: input.title || '',
    techStack: input.techStack || '',
  });
  if (typeof data?.description !== 'string' || typeof data?.summary !== 'string') {
    throw new AiRequestError('The AI returned an incomplete draft. Please try again.', 502);
  }
  return { description: data.description, summary: data.summary };
};

/**
 * Asks the server to write the admins' moderation report, the student's private
 * feedback and the public "At a glance" summary for a project the signed-in student
 * has just submitted or edited, so all three are ready before anyone looks (issue
 * #98). Fire-and-forget: the student never sees the report, and if a request fails
 * that piece is written when the project is opened.
 * The server skips anything already written for this version of the project.
 */
export function queueSubmissionReviews(projectId: string): void {
  for (const action of ['moderate', 'feedback', 'glance'] as const) {
    postToAi({ action, projectId }).catch((err) => {
      console.warn(`The ${action} request didn't go through:`, err?.message || err);
    });
  }
}

/**
 * Private feedback on a project, for its author or an admin. The server reuses the
 * saved feedback while the project hasn't changed and writes new feedback otherwise.
 */
export async function getStudentFeedback(projectId: string): Promise<{ feedback: StudentFeedback; stale: boolean }> {
  const data = await postToAi({ action: 'feedback', projectId });
  const feedback = toStudentFeedback(data?.feedback);
  if (!feedback) throw new AiRequestError('The feedback came back incomplete. Try again.', 0);
  return { feedback, stale: data?.stale === true };
}

/**
 * For admins: the moderation report for a project. The server reuses the saved one
 * while the project hasn't changed, and writes a new one otherwise (or on `refresh`).
 */
export async function getModerationReport(
  projectId: string,
  refresh = false
): Promise<{ report: ModerationReport; stale: boolean }> {
  const data = await postToAi({ action: 'moderate', projectId, ...(refresh && { refresh: true }) });
  const report = toModerationReport(data?.report);
  if (!report) throw new AiRequestError('The moderation report came back incomplete. Try again.', 0);
  return { report, stale: data?.stale === true };
}
