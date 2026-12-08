// Pure grading helpers for the Genesis quests. No I/O, so they are unit-tested directly.

/** Normalises file content: strips a UTF-8 BOM, unifies line endings. */
export function normalizeFileContent(raw: string): string {
  return raw.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

const SHEBANGS = new Set(['#!/bin/bash', '#!/usr/bin/env bash', '#!/usr/bin/bash']);

/** Accepts the common bash shebangs, ignoring trailing whitespace and extra inner spaces. */
export function isBashShebang(line: string): boolean {
  const compact = line.trim().replace(/^#!\s+/, '#!').replace(/\s+/g, ' ');
  return SHEBANGS.has(compact);
}

export interface TwoLineScriptCheck {
  ok: boolean;
  command: string;
  error?: string;
}

/**
 * A quest script must be: a bash shebang, then exactly one command line.
 * Blank lines and full-line comments after the shebang are ignored.
 */
export function checkTwoLineScript(
  file: { exists: boolean; content: string },
  filePath: string
): TwoLineScriptCheck {
  if (!file.exists) {
    return { ok: false, command: '', error: `File ${filePath} was not found.` };
  }
  const lines = normalizeFileContent(file.content)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { ok: false, command: '', error: `File ${filePath} is empty.` };
  }
  if (!isBashShebang(lines[0])) {
    return {
      ok: false,
      command: '',
      error: `Line 1 of ${filePath} must be a bash shebang such as "#!/bin/bash" (found "${lines[0].slice(0, 60)}").`,
    };
  }
  const commands = lines.slice(1).filter((l) => !l.startsWith('#'));
  if (commands.length === 0) {
    return { ok: false, command: '', error: `File ${filePath} only has the shebang line. Add your command on Line 2.` };
  }
  if (commands.length > 1) {
    return {
      ok: false,
      command: '',
      error: `File ${filePath} must contain exactly one command after the shebang (found ${commands.length}).`,
    };
  }
  return { ok: true, command: commands[0] };
}

/** Splits a simple command line into words (no quoting support needed for these tasks). */
function words(command: string): string[] {
  return command.trim().replace(/;\s*$/, '').split(/\s+/).filter(Boolean);
}

/** Task 0: print the working directory. */
export function isPwdCommand(command: string): boolean {
  const w = words(command);
  return w.length >= 1 && w[0] === 'pwd' && w.slice(1).every((f) => f === '-L' || f === '-P');
}

/**
 * Task 1: list all files, including hidden ones, in long format.
 * Accepts any combination of short flags containing `l` and `a` (or `A`),
 * e.g. `ls -la`, `ls -al`, `ls -l -a`, `ls -lA`, `ls -lah`, `ls -la .`,
 * and the long form `--all`.
 */
export function isListAllLongCommand(command: string): boolean {
  const w = words(command);
  if (w[0] !== 'ls') return false;

  const flags = new Set<string>();
  for (const token of w.slice(1)) {
    if (token === '.' || token === './') continue;
    if (token === '--all') {
      flags.add('a');
      continue;
    }
    if (token === '--almost-all') {
      flags.add('A');
      continue;
    }
    if (/^-[a-zA-Z]+$/.test(token)) {
      for (const ch of token.slice(1)) flags.add(ch);
      continue;
    }
    return false; // any other path or argument changes what is listed
  }
  return flags.has('l') && (flags.has('a') || flags.has('A'));
}

/** Task 2: create /tmp/gouni_lab and /tmp/gouni_lab/ready.txt, chained with &&. */
export function isGouniLabCommand(command: string): boolean {
  const parts = command.split('&&').map((p) => p.trim());
  if (parts.length !== 2) return false;
  const [mk, tc] = parts.map(words);
  const mkOk =
    mk[0] === 'mkdir' &&
    mk.slice(1).filter((t) => !t.startsWith('-')).length === 1 &&
    mk.slice(1).some((t) => t.replace(/\/+$/, '') === '/tmp/gouni_lab') &&
    mk.slice(1).every((t) => !t.startsWith('-') || t === '-p');
  const tcOk = tc[0] === 'touch' && tc.length === 2 && tc[1] === '/tmp/gouni_lab/ready.txt';
  return mkOk && tcOk;
}

/** Quest 1 README check. */
export function checkBabyStepsReadme(content: string): { passed: boolean; reason: string } {
  const trimmed = normalizeFileContent(content).trim();
  if (trimmed.length < 15) {
    return {
      passed: false,
      reason: `README.md is too short (${trimmed.length} chars). Write at least 15 characters including "Baby Steps".`,
    };
  }
  if (!/baby[\s_-]*steps/i.test(trimmed)) {
    return { passed: false, reason: 'README.md was found, but does not contain the phrase "Baby Steps".' };
  }
  return { passed: true, reason: `Verified README.md (${trimmed.length} chars) containing "Baby Steps".` };
}

/** Human message for a GitHub rate-limit response, using its reset header when present. */
export function rateLimitMessage(resetEpochSec: number | null, nowMs = Date.now()): string {
  if (!resetEpochSec) return 'GitHub API rate limit reached. Please wait a minute and try again.';
  const seconds = Math.max(1, Math.ceil(resetEpochSec - nowMs / 1000));
  const wait = seconds < 90 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
  return `GitHub API rate limit reached. Please try again in about ${wait}.`;
}

/** True when a GitHub repo list (starred / subscriptions) contains `fullName` (case-insensitive). */
export function repoListIncludes(list: unknown, fullName: string): boolean {
  if (!Array.isArray(list)) return false;
  const target = fullName.toLowerCase();
  return list.some((r: any) => typeof r?.full_name === 'string' && r.full_name.toLowerCase() === target);
}
