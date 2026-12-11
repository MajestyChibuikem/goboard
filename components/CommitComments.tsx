import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Comment, CommentCommitRef } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { formatDate } from '../services/utils';
import { CommentItem } from './CommentSection';
import { MentionTextarea } from './MentionTextarea';
import { Mention, keepMentionsInText } from '../utils/mentions';

interface CommitCommentsProps {
  commit: CommentCommitRef;
  /** Every comment on the project; this picks out the ones on `commit`. */
  comments: Comment[];
  onAddComment: (comment: Comment) => void;
  onRequireAuth: () => void;
  onProfileClick?: (uid: string) => void;
}

/** The discussion under one git commit in the Build Journey. */
export const CommitComments: React.FC<CommitCommentsProps> = ({
  commit,
  comments,
  onAddComment,
  onRequireAuth,
  onProfileClick,
}) => {
  const { user, profile } = useAuth();
  const [text, setText] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [mentions, setMentions] = useState<Mention[]>([]);

  const roots = comments.filter(c => c.parentCommit?.sha === commit.sha && !c.parentCommentId);
  const getReplies = (id: string) => comments.filter(c => c.parentCommentId === id);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const content = text.trim();
    if (!content) return;
    onAddComment({
      id: Date.now().toString(),
      author: profile?.displayName || user.email?.split('@')[0] || 'Student',
      content,
      date: new Date().toISOString(),
      authorUid: user.uid,
      authorPhotoURL: profile?.photoURL || null,
      parentUpdateId: null,
      parentCommentId: replyingTo,
      parentCommit: commit,
      ...(keepMentionsInText(content, mentions).length && { mentions: keepMentionsInText(content, mentions) }),
    });
    setText('');
    setMentions([]);
    setReplyingTo(null);
  };

  return (
    <div className="mt-2 mb-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/60 px-3.5">
      {roots.length > 0 && (
        <div>
          {roots.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
              depth={0}
              getReplies={getReplies}
              onProfileClick={onProfileClick}
              onReply={setReplyingTo}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}

      {user ? (
        <form onSubmit={submit} className="py-3">
          {replyingTo && (
            <p className="mb-2 text-[12px] text-blue-700 dark:text-blue-300">
              Replying to comment •{' '}
              <button type="button" onClick={() => setReplyingTo(null)} className="hover:underline cursor-pointer">
                Cancel
              </button>
            </p>
          )}
          <div className="flex items-end gap-2">
            <MentionTextarea
              value={text}
              onChange={setText}
              mentions={mentions}
              onMentionsChange={setMentions}
              excludeUid={user.uid}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
              }}
              rows={2}
              aria-label={`Comment on commit ${commit.shortSha}`}
              placeholder={roots.length ? 'Add to the discussion…' : 'Ask about this commit or give feedback… Type @ to tag someone.'}
              className="w-full block p-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 rounded-lg text-[13px] resize-none outline-none focus:ring-2 focus:ring-gouni-primary/20 focus:border-gouni-primary/40 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label={replyingTo ? 'Post reply' : 'Post comment'}
              className="shrink-0 p-2.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={onRequireAuth}
          className="w-full py-3 text-[12px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
        >
          Sign in to comment on this commit
        </button>
      )}
    </div>
  );
};
