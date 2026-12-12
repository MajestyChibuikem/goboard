import { useEffect, useMemo, useState } from 'react';
import type { CampaignConfig, ExamPaperSubmission } from '../../types';
import {
  subscribeToExamPapers,
  selectCoursePaperWinner,
  rejectCoursePaper,
} from '../../services/firestoreService';
import { useToast } from '../Toast';

// Moved out of AdminQueue.tsx unchanged; AdminQueue calls this hook so the state
// lives as long as the admin page does (switching tabs keeps drafts and filters).

/** Exam paper uploads grouped by course, and picking or rejecting them. */
export function useExamPapers(campaignConfig: CampaignConfig) {
  const { toast } = useToast();
  const [examPapers, setExamPapers] = useState<ExamPaperSubmission[]>([]);
  const [paperFilter, setPaperFilter] = useState<'pending' | 'decided' | 'all'>(
    'pending'
  );
  const [paperSearch, setPaperSearch] = useState('');
  const [paperProcessingId, setPaperProcessingId] = useState<string | null>(
    null
  );
  const [paperRejectId, setPaperRejectId] = useState<string | null>(null);
  const [paperRejectReason, setPaperRejectReason] = useState('');

  useEffect(() => {
    const unsub = subscribeToExamPapers(setExamPapers, 'all');
    return () => unsub();
  }, []);

  // Group exam papers by courseCode for side-by-side comparison
  const courseGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        courseCode: string;
        courseTitle: string;
        level: string;
        submissions: ExamPaperSubmission[];
        hasPending: boolean;
        hasWinner: boolean;
      }
    >();

    for (const paper of examPapers) {
      const code = paper.courseCode || 'UNKNOWN';
      if (!map.has(code)) {
        map.set(code, {
          courseCode: code,
          courseTitle: paper.courseTitle,
          level: paper.level,
          submissions: [],
          hasPending: false,
          hasWinner: false,
        });
      }
      const group = map.get(code)!;
      group.submissions.push(paper);
      if (paper.status === 'pending') group.hasPending = true;
      if (paper.status === 'approved') group.hasWinner = true;
    }

    // Sort submissions within each course by earliest upload first (slotNumber / createdAt asc)
    const groups = Array.from(map.values()).map((g) => ({
      ...g,
      submissions: g.submissions.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    }));

    return groups.filter((g) => {
      if (paperFilter === 'pending' && !g.hasPending) return false;
      if (paperFilter === 'decided' && g.hasPending) return false;

      if (paperSearch.trim()) {
        const q = paperSearch.toLowerCase();
        const codeMatch = g.courseCode.toLowerCase().includes(q);
        const titleMatch = (g.courseTitle || '').toLowerCase().includes(q);
        const uploaderMatch = g.submissions.some((s) =>
          (s.displayName || '').toLowerCase().includes(q)
        );
        return codeMatch || titleMatch || uploaderMatch;
      }
      return true;
    });
  }, [examPapers, paperFilter, paperSearch]);

  const handleSelectWinner = async (paper: ExamPaperSubmission) => {
    setPaperProcessingId(paper.id);
    try {
      await selectCoursePaperWinner(
        paper.id,
        paper.courseCode,
        paper.authorUid,
        campaignConfig.rewardPerPaper || 500
      );
      toast(
        `🏆 Selected ${paper.displayName}'s upload as winner for ${paper.courseCode} (+${campaignConfig.rewardPerPaper} GC)!`,
        'success'
      );
    } catch (err: any) {
      console.error('Failed to select winner:', err);
      toast(err?.message || 'Failed to select winner.', 'error');
    } finally {
      setPaperProcessingId(null);
    }
  };

  const handleRejectPaper = async (paper: ExamPaperSubmission) => {
    setPaperProcessingId(paper.id);
    try {
      await rejectCoursePaper(
        paper.id,
        paperRejectReason.trim() ||
          'Photo was blurry or unreadable. Slot reopened for a clearer scan.',
        paper.courseCode,
        paper.authorUid
      );
      toast(
        `Rejected ${paper.displayName}'s ${paper.courseCode} upload and reopened the slot.`,
        'info'
      );
    } catch (err: any) {
      console.error('Failed to reject paper:', err);
      toast(err?.message || 'Failed to reject paper.', 'error');
    } finally {
      setPaperProcessingId(null);
      setPaperRejectId(null);
      setPaperRejectReason('');
    }
  };

  const pendingPaperCount = examPapers.filter((p) => p.status === 'pending').length;

  return {
    examPapers,
    paperFilter,
    setPaperFilter,
    paperSearch,
    setPaperSearch,
    paperProcessingId,
    paperRejectId,
    setPaperRejectId,
    paperRejectReason,
    setPaperRejectReason,
    courseGroups,
    pendingPaperCount,
    handleSelectWinner,
    handleRejectPaper,
  };
}
export type ExamPapersState = ReturnType<typeof useExamPapers>;
