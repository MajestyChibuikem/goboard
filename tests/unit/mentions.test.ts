import { describe, it, expect } from 'vitest';
import { activeMentionQuery, insertMention, keepMentionsInText, splitMentions, nameSearchPrefixes } from '../../utils/mentions';

describe('activeMentionQuery', () => {
  it('finds the @ being typed', () => {
    expect(activeMentionQuery('hey @Ad', 7)).toEqual({ start: 4, query: 'Ad' });
    expect(activeMentionQuery('@', 1)).toEqual({ start: 0, query: '' });
    expect(activeMentionQuery('cc (@Ada Love', 13)).toEqual({ start: 4, query: 'Ada Love' });
  });
  it('ignores emails, finished lines and long runs', () => {
    expect(activeMentionQuery('me@example.com', 14)).toBeNull();
    expect(activeMentionQuery('@Ada\nnext', 9)).toBeNull();
    expect(activeMentionQuery('@ ada', 5)).toBeNull();
    expect(activeMentionQuery('@a b c d', 8)).toBeNull();
    expect(activeMentionQuery('no tag here', 11)).toBeNull();
  });
});

describe('insertMention', () => {
  it('replaces the query with the full name and a space', () => {
    expect(insertMention('hi @ad thanks', 6, 3, 'Ada Lovelace')).toEqual({ text: 'hi @Ada Lovelace thanks', caret: 17 });
    expect(insertMention('@ad', 3, 0, 'Ada')).toEqual({ text: '@Ada ', caret: 5 });
  });
});

describe('keepMentionsInText', () => {
  it('drops tags that were deleted and duplicates', () => {
    const a = { uid: 'a', name: 'Ada' };
    const b = { uid: 'b', name: 'Bob' };
    expect(keepMentionsInText('thanks @Ada', [a, b, a])).toEqual([a]);
  });
});

describe('splitMentions', () => {
  it('splits tagged names out, preferring the longest name', () => {
    const ada = { uid: 'a', name: 'Ada' };
    const adal = { uid: 'b', name: 'Ada Lovelace' };
    expect(splitMentions('hi @Ada Lovelace and @Ada!', [ada, adal])).toEqual([
      { text: 'hi ' },
      { text: '@Ada Lovelace', mention: adal },
      { text: ' and ' },
      { text: '@Ada', mention: ada },
      { text: '!' },
    ]);
  });
  it('treats special characters in names literally', () => {
    const m = { uid: 'x', name: 'J.(Dev)' };
    expect(splitMentions('@J.(Dev) ok', [m])).toEqual([{ text: '@J.(Dev)', mention: m }, { text: ' ok' }]);
  });
  it('returns the text unchanged without tags', () => {
    expect(splitMentions('@Ada hi', undefined)).toEqual([{ text: '@Ada hi' }]);
  });
});

describe('nameSearchPrefixes', () => {
  it('tries common capitalisations', () => {
    expect(nameSearchPrefixes('ada love')).toEqual(['ada love', 'Ada love', 'Ada Love']);
  });
});
