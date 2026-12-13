import {
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { auth } from '../firebase';
import { db } from '../firestoreDb';
import { reportDataError } from '../dataErrors';
import { reportXpEvent } from '../xpClient';
import { Project } from '../../types';
import { generateSlug } from '../utils';
import {
  isPermissionDenied,
  projectFromDoc,
  projectsCol,
  sanitizeFirestoreData,
} from './shared';

export async function getProjectById(projectId: string): Promise<Project | null> {
  try {
    const snap = await getDoc(doc(projectsCol, projectId));
    if (!snap.exists()) return null;
    return projectFromDoc(snap);
  } catch (err) {
    if (isPermissionDenied(err)) return null;
    throw err;
  }
}

export async function getProjectBySlugOrId(slugOrId: string): Promise<Project | null> {
  try {
    // First, try to find by slug
    const q = query(projectsCol, where('slug', '==', slugOrId), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return projectFromDoc(snap.docs[0]);
    }

    // Fallback to fetch by ID for older projects
    return await getProjectById(slugOrId);
  } catch (err) {
    // Not allowed to read it means "not found"; offline, quota and other failures
    // throw so the page can say so instead of claiming the project doesn't exist.
    if (isPermissionDenied(err)) return null;
    throw err;
  }
}

// ─── Projects ───

export function subscribeToProjects(
  /**
   * `fromCache` is true when Firestore answered from its cache instead of the server.
   * Once it decides it's offline, it reports an empty cached list even though nothing
   * has loaded, so an empty list from the cache means "offline", not "no projects".
   */
  callback: (projects: Project[], info: { fromCache: boolean }) => void,
  approvalFilter: 'approved' | 'pending' | 'all' = 'approved',
  isAdmin: boolean = false,
  userId?: string,
  /** Called when the projects can't be loaded at all (the listener has stopped). */
  onError?: (err: unknown) => void
) {
  let q;
  if (approvalFilter === 'all') {
    q = query(projectsCol, orderBy('datePosted', 'desc'));
  } else {
    q = query(
      projectsCol,
      where('approvalStatus', '==', approvalFilter),
      orderBy('datePosted', 'desc')
    );
  }

  let fallbackUnsub: (() => void) | undefined;

  const unsub = onSnapshot(
    q,
    (snapshot) => {
      let projects = snapshot.docs.map(projectFromDoc);

      // Filter out suspended projects unless user is admin or author
      if (!isAdmin) {
        projects = projects.filter(p => !p.isSuspended || (userId && p.authorUid === userId));
      }

      callback(projects, { fromCache: snapshot.metadata.fromCache });
    },
    (err) => {
      console.warn('subscribeToProjects index warning, falling back to in-memory sort:', err);
      if (approvalFilter !== 'all') {
        const fallbackQ = query(projectsCol, where('approvalStatus', '==', approvalFilter));
        fallbackUnsub = onSnapshot(
          fallbackQ,
          (snapshot) => {
            let projects = snapshot.docs.map(projectFromDoc);
            if (!isAdmin) {
              projects = projects.filter(p => !p.isSuspended || (userId && p.authorUid === userId));
            }
            projects.sort((a, b) => new Date(b.datePosted).getTime() - new Date(a.datePosted).getTime());
            callback(projects, { fromCache: snapshot.metadata.fromCache });
          },
          (fallbackErr) => {
            reportDataError('projects', fallbackErr);
            onError?.(fallbackErr);
          }
        );
      } else {
        reportDataError('projects', err);
        onError?.(err);
      }
    }
  );

  return () => {
    unsub();
    if (fallbackUnsub) {
      fallbackUnsub();
    }
  };
}

type ProjectAvailability = {
  available: boolean;
  titleTaken: boolean;
  slug?: string;
  message?: string;
};

const TITLE_TAKEN_MESSAGE = 'A project with this name already exists. Please choose a different title.';

/**
 * Used only when the server check is unreachable. One indexed query for an approved
 * project with the same title (the rules only let clients read approved projects),
 * instead of downloading every project.
 */
async function checkProjectAvailabilityClientFallback(title: string): Promise<ProjectAvailability> {
  const normalized = title.trim().toLowerCase();
  const baseSlug = generateSlug(title) || 'project';
  const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  try {
    const snap = await getDocs(
      query(
        projectsCol,
        where('approvalStatus', '==', 'approved'),
        where('titleLower', '==', normalized),
        limit(1)
      )
    );
    if (!snap.empty) {
      return { available: false, titleTaken: true, slug: baseSlug, message: TITLE_TAKEN_MESSAGE };
    }
  } catch (err) {
    console.warn('Client availability check failed, using generated slug:', err);
  }
  return { available: true, titleTaken: false, slug: uniqueSlug };
}

// The modal checks the title as the student types and createProject checks again on
// submit. A short cache keeps that second check from costing another round trip.
const availabilityCache = new Map<string, { at: number; result: ProjectAvailability }>();
const AVAILABILITY_CACHE_MS = 30_000;

export async function checkProjectAvailability(title: string): Promise<ProjectAvailability> {
  const key = title.trim().toLowerCase();
  const cached = availabilityCache.get(key);
  if (cached && Date.now() - cached.at < AVAILABILITY_CACHE_MS) {
    return cached.result;
  }

  let result: ProjectAvailability | null = null;
  try {
    const currentUser = auth.currentUser;
    const token = currentUser ? await currentUser.getIdToken() : '';
    const response = await fetch('/api/project-availability', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ title }),
    });

    if (response.ok) {
      const data = await response.json();
      if (!data.fallback) result = data;
    }
  } catch (err) {
    console.warn('Server availability check unreachable, falling back to client check:', err);
  }

  if (!result) result = await checkProjectAvailabilityClientFallback(title);
  availabilityCache.set(key, { at: Date.now(), result });
  return result;
}

export async function isProjectTitleTaken(title: string): Promise<boolean> {
  try {
    const res = await checkProjectAvailability(title);
    return res.titleTaken;
  } catch (err) {
    console.warn('Availability check fallback error:', err);
    return false;
  }
}

export async function createProject(
  data: Omit<Project, 'id' | 'likes' | 'datePosted' | 'comments' | 'screenshots' | 'updates'>,
  authorUid: string
) {
  // Enforce unique title & secure slug generation via server endpoint
  const availability = await checkProjectAvailability(data.title);
  if (availability.titleTaken) {
    throw new Error(availability.message || TITLE_TAKEN_MESSAGE);
  }

  const slug = availability.slug || generateSlug(data.title) || `project-${Date.now().toString().slice(-4)}`;

  // Deep sanitize data to recursively strip undefined properties
  const cleanData = sanitizeFirestoreData(data);

  const docRef = await addDoc(projectsCol, {
    ...cleanData,
    slug,
    titleLower: data.title.trim().toLowerCase(),
    likes: 0,
    datePosted: serverTimestamp(),
    comments: [],
    screenshots: [],
    status: data.status || 'idea',
    updates: [],
    authorUid,
    approvalStatus: 'pending',
    xpMilestonesAwarded: [],
  });

  // The project is saved; the XP award doesn't need to hold up the modal. A failed
  // award is queued by reportXpEvent and retried.
  availabilityCache.delete(data.title.trim().toLowerCase());
  void reportXpEvent({ type: 'PROJECT_SUBMITTED', projectId: docRef.id }).catch(console.warn);

  return docRef.id;
}

export async function updateProjectField(projectId: string, fields: Partial<Record<string, any>>) {
  const ref = doc(db, 'projects', projectId);
  await updateDoc(ref, fields);
}
