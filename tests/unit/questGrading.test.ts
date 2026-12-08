import { describe, it, expect } from 'vitest';
import {
  normalizeFileContent,
  isBashShebang,
  checkTwoLineScript,
  isPwdCommand,
  isListAllLongCommand,
  isGouniLabCommand,
  checkBabyStepsReadme,
  rateLimitMessage,
} from '../../api/_lib/questGrading';

const file = (content: string) => ({ exists: true, content });

describe('normalizeFileContent', () => {
  it('strips a UTF-8 BOM (files saved on Windows)', () => {
    expect(normalizeFileContent('﻿#!/bin/bash\npwd')).toBe('#!/bin/bash\npwd');
  });
  it('unifies CRLF and CR line endings', () => {
    expect(normalizeFileContent('a\r\nb\rc')).toBe('a\nb\nc');
  });
});

describe('isBashShebang', () => {
  it.each(['#!/bin/bash', '#!/usr/bin/env bash', '#!/usr/bin/bash', '#! /bin/bash', '#!/bin/bash   '])(
    'accepts %j',
    (line) => expect(isBashShebang(line)).toBe(true)
  );
  it.each(['#!/bin/sh', '#!/usr/bin/env python3', '# /bin/bash', 'bash'])('rejects %j', (line) =>
    expect(isBashShebang(line)).toBe(false)
  );
});

describe('checkTwoLineScript', () => {
  it('passes a correct script with BOM and CRLF', () => {
    const r = checkTwoLineScript(file('﻿#!/bin/bash\r\npwd\r\n'), 'f');
    expect(r).toEqual({ ok: true, command: 'pwd' });
  });
  it('ignores blank lines and comments after the shebang', () => {
    const r = checkTwoLineScript(file('#!/bin/bash\n\n# prints the dir\npwd\n\n'), 'f');
    expect(r.ok).toBe(true);
    expect(r.command).toBe('pwd');
  });
  it('fails a missing file, empty file, or shebang-only file', () => {
    expect(checkTwoLineScript({ exists: false, content: '' }, 'f').ok).toBe(false);
    expect(checkTwoLineScript(file('  \n'), 'f').ok).toBe(false);
    expect(checkTwoLineScript(file('#!/bin/bash\n'), 'f').ok).toBe(false);
  });
  it('fails a wrong shebang', () => {
    const r = checkTwoLineScript(file('#!/bin/sh\npwd'), 'f');
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Line 1');
  });
  it('fails more than one command', () => {
    expect(checkTwoLineScript(file('#!/bin/bash\npwd\nls'), 'f').ok).toBe(false);
  });
});

describe('isPwdCommand', () => {
  it.each(['pwd', 'pwd ', 'pwd -L', 'pwd -P', 'pwd;'])('accepts %j', (c) => expect(isPwdCommand(c)).toBe(true));
  it.each(['echo $PWD', 'pwd /tmp', 'ls', 'pwdx'])('rejects %j', (c) => expect(isPwdCommand(c)).toBe(false));
});

describe('isListAllLongCommand', () => {
  it.each([
    'ls -la',
    'ls -al',
    'ls -a -l',
    'ls -l -a',
    'ls -lA',
    'ls -Al',
    'ls -lah',
    'ls -la .',
    'ls -la ./',
    'ls -l --all',
    'ls --all -l',
    'ls  -la ',
  ])('accepts %j', (c) => expect(isListAllLongCommand(c)).toBe(true));

  it.each(['ls', 'ls -l', 'ls -a', 'ls -la /tmp', 'ls -la *', 'dir -la', 'ls -la && rm -rf x', 'echo ls -la'])(
    'rejects %j',
    (c) => expect(isListAllLongCommand(c)).toBe(false)
  );
});

describe('isGouniLabCommand', () => {
  it.each([
    'mkdir /tmp/gouni_lab && touch /tmp/gouni_lab/ready.txt',
    'mkdir -p /tmp/gouni_lab && touch /tmp/gouni_lab/ready.txt',
    'mkdir /tmp/gouni_lab/ && touch /tmp/gouni_lab/ready.txt',
    'mkdir /tmp/gouni_lab&&touch /tmp/gouni_lab/ready.txt',
  ])('accepts %j', (c) => expect(isGouniLabCommand(c)).toBe(true));

  it.each([
    'mkdir /tmp/gouni_lab; touch /tmp/gouni_lab/ready.txt',
    'mkdir /tmp/gouni_lab',
    'touch /tmp/gouni_lab/ready.txt && mkdir /tmp/gouni_lab',
    'mkdir /tmp/other && touch /tmp/gouni_lab/ready.txt',
    'mkdir /tmp/gouni_lab && touch ready.txt',
    'echo mkdir /tmp/gouni_lab && touch /tmp/gouni_lab/ready.txt',
  ])('rejects %j', (c) => expect(isGouniLabCommand(c)).toBe(false));
});

describe('checkBabyStepsReadme', () => {
  it('passes with the phrase in any case or spacing', () => {
    expect(checkBabyStepsReadme('# GoQuests - BABY STEPS\nMy journey').passed).toBe(true);
    expect(checkBabyStepsReadme('﻿# baby-steps on GoBoard quests').passed).toBe(true);
  });
  it('fails short or missing phrase', () => {
    expect(checkBabyStepsReadme('Baby Steps').passed).toBe(false);
    expect(checkBabyStepsReadme('# My first repo on GoBoard').passed).toBe(false);
  });
});

describe('rateLimitMessage', () => {
  it('gives a retry time from the reset header', () => {
    const now = 1_000_000_000_000;
    expect(rateLimitMessage(now / 1000 + 30, now)).toContain('30 seconds');
    expect(rateLimitMessage(now / 1000 + 600, now)).toContain('10 minutes');
    expect(rateLimitMessage(null)).toContain('wait a minute');
  });
});

describe('repoListIncludes', () => {
  it('matches full names case-insensitively', async () => {
    const { repoListIncludes } = await import('../../api/_lib/questGrading');
    const list = [{ full_name: 'someone/else' }, { full_name: 'MajestyChibuikem/GoBoard' }];
    expect(repoListIncludes(list, 'majestychibuikem/goboard')).toBe(true);
    expect(repoListIncludes(list, 'majestychibuikem/other')).toBe(false);
    expect(repoListIncludes(null, 'a/b')).toBe(false);
    expect(repoListIncludes([{ name: 'goboard' }], 'a/goboard')).toBe(false);
  });
});
