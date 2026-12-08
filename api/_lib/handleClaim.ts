import { normalizeHandle, validateHandle } from '../../shared/handles.js';

export type ClaimDecision =
  | { ok: true; handle: string; releaseHandle: string | null; noop: boolean }
  | { ok: false; status: number; error: string };

/**
 * Decides whether `uid` may take `rawHandle`, given what is stored now.
 *
 * - A handle the user picked themselves is permanent (`handleLocked`).
 * - A handle assigned automatically (backfill) can be swapped once; the old one is released.
 */
export function decideHandleClaim(input: {
  uid: string;
  rawHandle: unknown;
  currentOwnerUid: string | null; // owner of handles/{handle}, if it exists
  userExists: boolean;
  userHandle: string | null;
  userHandleLocked: boolean;
}): ClaimDecision {
  if (typeof input.rawHandle !== 'string') {
    return { ok: false, status: 400, error: 'A handle is required.' };
  }
  const handle = normalizeHandle(input.rawHandle);
  const invalid = validateHandle(handle);
  if (invalid) return { ok: false, status: 400, error: invalid };

  if (!input.userExists) {
    return { ok: false, status: 404, error: 'Finish creating your profile first.' };
  }

  if (input.userHandle === handle) {
    return { ok: true, handle, releaseHandle: null, noop: !!input.userHandleLocked };
  }

  if (input.userHandleLocked && input.userHandle) {
    return { ok: false, status: 409, error: `Your handle is already set to @${input.userHandle} and can't be changed.` };
  }

  if (input.currentOwnerUid && input.currentOwnerUid !== input.uid) {
    return { ok: false, status: 409, error: 'That handle is taken. Try another.' };
  }

  return { ok: true, handle, releaseHandle: input.userHandle, noop: false };
}
