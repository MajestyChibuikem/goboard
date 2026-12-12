import React from 'react';
import { m as motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { DisplayNameEditState } from './useDisplayNameEdit';

/** Part of the profile page (moved out of UserProfile.tsx unchanged). */
export function EditNameModal({ nameEdit }: {
  nameEdit: DisplayNameEditState;
}) {
  const { setShowEditName, newName, setNewName, editingName, handleSaveDisplayName } = nameEdit;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={() => setShowEditName(false)}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 14 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-float w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-neutral-100 dark:border-neutral-800">
          <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Edit Display Name</h2>
          <motion.button aria-label="Close"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setShowEditName(false)}
            className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-neutral-400 dark:text-neutral-500" />
          </motion.button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-neutral-700 dark:text-neutral-300 mb-2">New Display Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter your new display name"
              className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl focus:ring-2 focus:ring-gouni-primary/20 focus:border-gouni-primary/40 outline-none text-sm transition"
              autoFocus
            />
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-200 dark:border-yellow-800/60 rounded-xl p-3">
            <p className="text-[12px] text-yellow-800 dark:text-yellow-200">
              ⚠️ <strong>This is your only chance to change your display name.</strong> Choose wisely!
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowEditName(false)}
              className="flex-1 px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveDisplayName}
              disabled={editingName}
              className="flex-1 px-4 py-2.5 bg-gouni-primary text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {editingName ? 'Updating...' : 'Save Name'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
