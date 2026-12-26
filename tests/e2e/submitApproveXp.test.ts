import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { doc, getDoc } from 'firebase/firestore';
import { dbOf, signInAs, startE2e, stopE2e, xpCalls } from './harness';

// End-to-end smoke test of submit → approve → XP (issue #70), through the app's own
// createProject and approveProject. See harness.ts for what is real and what isn't.

const STUDENT = 'e2e-student';
const ADMIN = 'e2e-admin';

let XP_VALUES: typeof import('../../api/_lib/xpRules').XP_VALUES;
let adminDb: import('firebase-admin/firestore').Firestore;

async function userXp(uid: string) {
  const snap = await adminDb.collection('users').doc(uid).get();
  return { xp: Number(snap.get('xp')) || 0, ledgerIds: (snap.get('xpLedgerIds') as string[]) || [] };
}

beforeAll(async () => {
  adminDb = await startE2e([
    { uid: STUDENT, profile: { displayName: 'E2E Student', xp: 0, seasonXp: 0, xpLedgerIds: [], isAdmin: false } },
    { uid: ADMIN, claims: { admin: true } },
  ]);
  ({ XP_VALUES } = await import('../../api/_lib/xpRules'));
});

afterAll(stopE2e);

describe('submit → approve → XP', () => {
  let projectId: string;

  it('a student submits a project: it is pending and pays no XP yet', async () => {
    const { createProject } = await signInAs(STUDENT);
    projectId = await createProject(
      {
        title: 'E2E Attendance Tracker',
        description: 'Takes class attendance with QR codes.',
        studentName: 'E2E Student',
        displayName: 'E2E Student',
        level: '300 Level',
        category: 'Web App' as any,
        techStack: ['React'],
        imageUrl: '',
        status: 'beta',
      } as any,
      STUDENT
    );

    const project = await getDoc(doc(dbOf(STUDENT), 'projects', projectId));
    expect(project.get('approvalStatus')).toBe('pending');
    expect(project.get('authorUid')).toBe(STUDENT);

    // createProject reports the submission without waiting for it.
    await vi.waitFor(() => expect(xpCalls.some((c) => c.type === 'PROJECT_SUBMITTED')).toBe(true));
    const submitted = xpCalls.find((c) => c.type === 'PROJECT_SUBMITTED')!;
    expect(submitted.status).toBe(200);
    expect(submitted.body).toMatchObject({ awarded: 0, reason: 'PAID_ON_APPROVAL' });
    expect((await userXp(STUDENT)).xp).toBe(0);
  });

  it('the student cannot claim approval XP for their own project', async () => {
    const { reportXpEvent } = await signInAs(STUDENT);
    const result = await reportXpEvent({ type: 'PROJECT_APPROVED', projectId });
    expect(result.awarded).toBe(0);
    expect(xpCalls.at(-1)).toMatchObject({ type: 'PROJECT_APPROVED', status: 403 });
    expect((await userXp(STUDENT)).xp).toBe(0);
  });

  it('an admin approves it: the author is paid once, with a ledger entry per grant', async () => {
    const { approveProject } = await signInAs(ADMIN);
    await approveProject(projectId);

    const project = await getDoc(doc(dbOf(ADMIN), 'projects', projectId));
    expect(project.get('approvalStatus')).toBe('approved');

    const approved = xpCalls.at(-1)!;
    expect(approved).toMatchObject({ uid: ADMIN, type: 'PROJECT_APPROVED', status: 200 });
    const expected = XP_VALUES.SUBMIT_PROJECT + XP_VALUES.FIRST_PROJECT + XP_VALUES.PROJECT_APPROVED;
    expect(expected).toBeGreaterThan(0);
    expect(approved.body.awarded).toBe(expected);

    const { xp, ledgerIds } = await userXp(STUDENT);
    expect(xp).toBe(expected);
    const keys = [`submit_${projectId}`, `first_${STUDENT}`, `approve_${projectId}`];
    expect(ledgerIds).toEqual(expect.arrayContaining(keys));
    for (const key of keys) {
      const entry = await adminDb.collection('xpLedger').doc(key).get();
      expect(entry.exists, key).toBe(true);
      expect(entry.get('userId') ?? entry.get('uid'), key).toBe(STUDENT);
    }
  });

  it('approving again pays nothing more', async () => {
    const { approveProject } = await signInAs(ADMIN);
    const before = await userXp(STUDENT);
    const ledgerBefore = (await adminDb.collection('xpLedger').get()).size;

    await approveProject(projectId);

    expect(xpCalls.at(-1)).toMatchObject({ type: 'PROJECT_APPROVED', status: 200 });
    expect(xpCalls.at(-1)!.body.awarded).toBe(0);
    expect(await userXp(STUDENT)).toEqual(before);
    expect((await adminDb.collection('xpLedger').get()).size).toBe(ledgerBefore);
  });
});
