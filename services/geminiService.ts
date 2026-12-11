import { Project, GeminiInsight } from "../types";
import { auth } from "./firebase";

export const generateProjectInsight = async (project: Project): Promise<GeminiInsight> => {
  try {
    const response = await fetch('/api/insight', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: project.title,
        description: project.description,
        techStack: project.techStack,
        category: project.category,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return data as GeminiInsight;
  } catch (error) {
    console.error("Gemini Insight Error:", error);
    return {
      review: "Our AI analyst is currently offline. Great job on the project though!",
      impact: "This project likely addresses a key problem in its domain.",
      suggestion: "Consider documenting your API endpoints for better developer experience."
    };
  }
};

export interface ProjectSummaryDraft {
  /** Short one/two-sentence blurb for cards and the submission form. */
  description: string;
  /** Longer paragraph shown on the public project page. */
  summary: string;
}

/**
 * Ask the server to draft a project description + summary from the repo behind
 * `repoFullName` (e.g. "gouni/shuttle-tracker"). Requires a signed-in user;
 * throws an Error with a user-presentable message on failure.
 */
export const generateProjectSummary = async (input: {
  repoFullName: string;
  title?: string;
  techStack?: string;
}): Promise<ProjectSummaryDraft> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sign in to draft a description with AI.');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch('/api/insight', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      action: 'describe',
      repoFullName: input.repoFullName,
      title: input.title || '',
      techStack: input.techStack || '',
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `AI draft failed (HTTP ${response.status}).`);
  }
  if (typeof data?.description !== 'string' || typeof data?.summary !== 'string') {
    throw new Error('The AI returned an incomplete draft. Please try again.');
  }
  return { description: data.description, summary: data.summary };
};
