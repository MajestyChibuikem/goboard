import React from 'react';
import { Button } from '../Button';
import { Check, X, BadgeCheck } from 'lucide-react';
import type { IdVerificationState } from './useIdVerification';
import type { LightboxState } from './useLightbox';

/** The "id-verification" tab of the admin page (moved out of AdminQueue.tsx unchanged). */
export function IdVerificationTab({
  ids,
  openLightbox,
}: {
  ids: IdVerificationState;
  openLightbox: LightboxState['openLightbox'];
}) {
  const {
    pendingVerifications,
    verifyProcessingUid,
    verifyRejectUid,
    setVerifyRejectUid,
    verifyRejectReason,
    setVerifyRejectReason,
    handleVerifyStudent,
    handleRejectStudentId,
  } = ids;

  return (
    <div className="space-y-4">
      {pendingVerifications.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <BadgeCheck className="w-10 h-10 text-neutral-200 dark:text-neutral-700 mx-auto mb-3" />
          <p className="text-[14px] font-medium text-neutral-900 dark:text-white mb-1">
            No pending Student ID verifications
          </p>
          <p className="text-[13px] text-neutral-400 dark:text-neutral-500">
            When students upload their GoUni Student ID card to qualify for
            Payday, they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendingVerifications.map((student) => (
            <div
              key={student.uid}
              className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {student.photoURL ? (
                      <img
                        src={student.photoURL}
                        alt=""
                        className="w-11 h-11 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold flex items-center justify-center">
                        {(student.displayName || 'S')
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                        {student.displayName || 'Student'}
                      </div>
                      <div className="text-xs text-neutral-400 dark:text-neutral-500 truncate">
                        {student.email}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {student.department && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                            {student.department}
                          </span>
                        )}
                        {student.academicLevel && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                            {student.academicLevel}
                          </span>
                        )}
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60">
                          {(student.goCoins || 0).toLocaleString()} GC
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Student ID Card Photo */}
                {student.studentIdCardUrl ? (
                  <div>
                    <div className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-1.5">
                      Uploaded GoUni Student ID Card (Click to Zoom)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openLightbox(
                          [student.studentIdCardUrl],
                          0,
                          `Student ID Card — ${student.displayName} (${student.email})`
                        )
                      }
                      className="w-full h-48 rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 relative group cursor-pointer"
                    >
                      <img
                        src={student.studentIdCardUrl}
                        alt="Student ID Card"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold">
                        Inspect Full Size
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs">
                    No ID card image URL found on this profile.
                  </div>
                )}
              </div>

              {/* Approve / Reject Controls */}
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800">
                {verifyRejectUid === student.uid ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={verifyRejectReason}
                      onChange={(e) =>
                        setVerifyRejectReason(e.target.value)
                      }
                      placeholder="Reason for rejecting ID card (e.g. Name/photo blurry)..."
                      className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        className="rounded-xl bg-red-600 hover:bg-red-700 text-xs flex-1"
                        onClick={() =>
                          handleRejectStudentId(
                            student.uid,
                            student.displayName || 'Student'
                          )
                        }
                        isLoading={verifyProcessingUid === student.uid}
                      >
                        Confirm Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-xl text-xs"
                        onClick={() => {
                          setVerifyRejectUid(null);
                          setVerifyRejectReason('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs flex-1"
                      onClick={() =>
                        handleVerifyStudent(
                          student.uid,
                          student.displayName || 'Student'
                        )
                      }
                      isLoading={verifyProcessingUid === student.uid}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Verify Student ID
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs"
                      onClick={() => setVerifyRejectUid(student.uid)}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
