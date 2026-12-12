import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Project } from '../../types';
import { getUserProjects, getUserContributedProjects } from '../../services/firestoreService';

// Moved out of UserProfile.tsx unchanged; UserProfile calls this hook, so the state
// lives as long as the profile page does.

/** The signed-in student's own projects and the ones they contributed to. */
export function useMyProjects(user: User | null) {
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [contributedProjects, setContributedProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      Promise.all([
        getUserProjects(user.uid),
        getUserContributedProjects(user.uid),
      ])
        .then(([own, contributed]) => {
          setMyProjects(own);
          setContributedProjects(contributed);
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user]);

  return { myProjects, contributedProjects, setContributedProjects, loading };
}
export type MyProjectsState = ReturnType<typeof useMyProjects>;
