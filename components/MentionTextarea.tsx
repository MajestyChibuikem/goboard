import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { searchUsersByName } from '../services/firestoreService';
import { activeMentionQuery, insertMention, Mention } from '../utils/mentions';
import { UserAvatar } from './UserAvatar';

type Person = { uid: string; displayName: string; photoURL: string | null; handle?: string | null };

type TextareaProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>;

interface MentionTextareaProps extends TextareaProps {
  value: string;
  onChange: (value: string) => void;
  /** Tags picked so far. The parent keeps them and sends them with the comment. */
  mentions: Mention[];
  onMentionsChange: (mentions: Mention[]) => void;
  /** Leave yourself out of the suggestions. */
  excludeUid?: string;
}

// Remembers recent searches so typing back and forth doesn't re-query Firestore.
const searchCache = new Map<string, Promise<Person[]>>();
function search(query: string): Promise<Person[]> {
  const key = query.toLowerCase();
  if (!searchCache.has(key)) {
    searchCache.set(key, searchUsersByName(query).catch(() => {
      searchCache.delete(key);
      return [];
    }));
  }
  return searchCache.get(key)!;
}

/**
 * A comment textarea where typing "@" and a few letters suggests people to tag.
 * Arrow keys move through the list, Enter or Tab picks, Esc closes it.
 */
export const MentionTextarea: React.FC<MentionTextareaProps> = ({
  value,
  onChange,
  mentions,
  onMentionsChange,
  excludeUid,
  onKeyDown,
  ...textareaProps
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [active, setActive] = useState<{ start: number; query: string } | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [highlight, setHighlight] = useState(0);
  // Where the caret goes once a picked name is in the text
  const pendingCaret = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && pendingCaret.current != null) {
      el.focus();
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [value]);

  const updateActive = (text: string, caret: number | null) => {
    setActive(caret == null ? null : activeMentionQuery(text, caret));
  };

  useEffect(() => {
    if (!active || active.query.trim().length < 1) {
      setPeople([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      search(active.query.trim()).then((found) => {
        if (cancelled) return;
        setPeople(found.filter((p) => p.uid !== excludeUid));
        setHighlight(0);
      });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active?.query, excludeUid]);

  const open = !!active && people.length > 0;

  const pick = (person: Person) => {
    if (!active) return;
    // The "@query" being replaced runs from the @ to the end of what was typed after it
    const end = active.start + 1 + active.query.length;
    const next = insertMention(value, end, active.start, person.displayName);
    pendingCaret.current = next.caret;
    onChange(next.text);
    if (!mentions.some((m) => m.uid === person.uid && m.name === person.displayName)) {
      onMentionsChange([...mentions, { uid: person.uid, name: person.displayName }]);
    }
    setActive(null);
    setPeople([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setHighlight((h) => (h + step + people.length) % people.length);
        return;
      }
      if ((e.key === 'Enter' && !e.metaKey && !e.ctrlKey) || e.key === 'Tab') {
        e.preventDefault();
        pick(people[highlight]);
        return;
      }
      if (e.key === 'Escape') {
        // Close just the list, not the dialog the comment box is in
        e.preventDefault();
        e.stopPropagation();
        setActive(null);
        return;
      }
    }
    onKeyDown?.(e);
  };

  return (
    <div className="relative flex-grow">
      <textarea
        {...textareaProps}
        ref={ref}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          updateActive(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={handleKeyDown}
        onClick={(e) => updateActive(value, e.currentTarget.selectionStart)}
        onBlur={() => setTimeout(() => setActive(null), 150)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${highlight}` : undefined}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="People to tag"
          className="absolute left-0 right-0 top-full mt-1 z-30 max-h-64 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-lg py-1"
        >
          {people.map((person, i) => (
            <li
              key={person.uid}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              // mousedown, so the textarea doesn't lose focus before the pick
              onMouseDown={(e) => {
                e.preventDefault();
                pick(person);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer text-[13px] ${
                i === highlight ? 'bg-neutral-100 dark:bg-neutral-800' : ''
              }`}
            >
              <UserAvatar uid={person.uid} photoURL={person.photoURL} fallbackName={person.displayName} size="sm" />
              <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">{person.displayName}</span>
              {person.handle && (
                <span className="text-[12px] text-neutral-500 dark:text-neutral-400 truncate">@{person.handle}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
