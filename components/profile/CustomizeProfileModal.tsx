import React from 'react';
import { m as motion } from 'framer-motion';
import {
  Check,
  X,
  Palette,
  Sparkles,
  Pipette,
  Dices,
} from 'lucide-react';
import {
  DISCORD_BANNER_PRESETS,
  PROFILE_ACCENT_COLORS,
  AESTHETIC_GRADIENT_PRESETS,
  ACADEMIC_LEVELS,
} from '../../constants';
import type { ProfileDisplay } from './profileDisplay';
import type { ProfileUploadsState } from './useProfileUploads';
import type { ProfileStyleState } from './useProfileStyle';
import type { UserProfile as Profile } from '../../contexts/AuthContext';

/** Part of the profile page (moved out of UserProfile.tsx unchanged). */
export function CustomizeProfileModal({ view, uploads, style, profile }: {
  view: ProfileDisplay;
  uploads: ProfileUploadsState;
  style: ProfileStyleState;
  profile: Profile;
}) {
  const { accentColor } = view;
  const { handleRemoveCustomBanner } = uploads;
  const { setShowCustomizeModal, savingProfile, customForm, setCustomForm, bannerTab, setBannerTab, gradientType, gradientDeg, gradientFrom, gradientVia, gradientTo, hasGradientVia, handleUpdateCustomGradient, handleRandomizeGradient, handleApplyPalette, handleSaveCustomization, buildGradientString } = style;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={() => setShowCustomizeModal(false)}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 14 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-float w-full max-w-lg max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-neutral-100 dark:border-neutral-800 sticky top-0 bg-white dark:bg-neutral-900 z-10">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Customize Profile</h2>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">Personalize your banner, theme accent, and bio</p>
          </div>
          <motion.button aria-label="Close"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setShowCustomizeModal(false)}
            className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-neutral-400 dark:text-neutral-500" />
          </motion.button>
        </div>

      <form onSubmit={handleSaveCustomization} className="p-6 space-y-5">
        {/* ── Banner Theme & Custom Gradient Studio ── */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2.5">
            <div>
              <label className="text-xs font-bold text-neutral-900 dark:text-neutral-100">Profile Banner Theme</label>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500">Choose a designer preset or build your own custom gradient</p>
            </div>
            {profile.bannerUrl && (
              <button
                type="button"
                onClick={handleRemoveCustomBanner}
                className="text-[11px] text-red-600 dark:text-red-400 hover:underline font-semibold self-start sm:self-auto cursor-pointer"
              >
                Remove custom banner image
              </button>
            )}
          </div>

          {/* Sub-tabs: Presets vs Custom Gradient Studio */}
          <div className="flex p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl mb-3 w-full">
            <button
              type="button"
              onClick={() => {
                setBannerTab('presets');
                if (customForm.bannerPreset === 'custom') {
                  setCustomForm((prev) => ({
                    ...prev,
                    bannerPreset: 'gradient-blue',
                    bannerCustomGradient: null,
                  }));
                }
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                bannerTab === 'presets'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-2xs'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Designer Presets
            </button>
            <button
              type="button"
              onClick={() => {
                setBannerTab('custom');
                const grad = buildGradientString(
                  gradientType,
                  gradientDeg,
                  gradientFrom,
                  gradientTo,
                  hasGradientVia,
                  gradientVia
                );
                setCustomForm((prev) => ({
                  ...prev,
                  bannerPreset: 'custom',
                  bannerCustomGradient: grad,
                }));
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                bannerTab === 'custom'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-2xs'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              Custom Gradient Studio
            </button>
          </div>

          {bannerTab === 'presets' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {Object.entries(DISCORD_BANNER_PRESETS).map(([key, preset]) => {
                const isSelected =
                  customForm.bannerPreset === key && !customForm.bannerCustomGradient;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setCustomForm({
                        ...customForm,
                        bannerPreset: key,
                        bannerCustomGradient: null,
                      })
                    }
                    className={`h-13 rounded-xl overflow-hidden relative border-2 transition text-left cursor-pointer ${
                      isSelected
                        ? 'border-neutral-900 dark:border-white scale-[1.02] shadow-xs ring-1 ring-neutral-900 dark:ring-white'
                        : 'border-transparent opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className={`w-full h-full ${preset.className}`} />
                    <span className="absolute bottom-1.5 left-2 text-[10px] font-bold text-white drop-shadow-sm flex items-center gap-1">
                      {preset.label}
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3.5 bg-neutral-50 dark:bg-neutral-800/60 p-3.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800">
              {/* Live Gradient Preview Strip */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider">
                    Live Banner Preview
                  </span>
                  <button
                    type="button"
                    onClick={handleRandomizeGradient}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 transition-colors shadow-2xs cursor-pointer"
                    title="Generate aesthetic random gradient"
                  >
                    <Dices className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    Surprise Me
                  </button>
                </div>
                <div
                  className="h-16 w-full rounded-xl shadow-inner relative overflow-hidden flex items-center px-4 justify-between transition"
                  style={{
                    background:
                      customForm.bannerCustomGradient ||
                      buildGradientString(
                        gradientType,
                        gradientDeg,
                        gradientFrom,
                        gradientTo,
                        hasGradientVia,
                        gradientVia
                      ),
                  }}
                >
                  <div
                    className="absolute inset-0 opacity-20 pointer-events-none"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(255,255,255,0.3) 0%, transparent 40%)',
                    }}
                  />
                  <div className="relative z-10 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white text-xs font-bold shadow-xs">
                      {(profile?.displayName || 'U').charAt(0).toUpperCase()}
                    </div>
                    <span className="text-xs font-bold text-white drop-shadow-sm">
                      {customForm.department || 'Custom Profile Banner'}
                    </span>
                  </div>
                  <span className="relative z-10 text-[10px] font-mono text-white/90 bg-black/30 px-2 py-0.5 rounded-md backdrop-blur-xs">
                    {gradientType === 'radial' ? 'Radial' : gradientDeg}
                  </span>
                </div>
              </div>

              {/* Direction / Type Selector */}
              <div>
                <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1.5">
                  Gradient Flow
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '↘ 135°', deg: '135deg', type: 'linear' as const },
                    { label: '➡ 90°', deg: '90deg', type: 'linear' as const },
                    { label: '⬇ 180°', deg: '180deg', type: 'linear' as const },
                    { label: '↗ 45°', deg: '45deg', type: 'linear' as const },
                    { label: '◎ Radial', deg: '135deg', type: 'radial' as const },
                  ].map((d) => {
                    const isSelected =
                      gradientType === d.type &&
                      (d.type === 'radial' || gradientDeg === d.deg);
                    return (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => handleUpdateCustomGradient({ type: d.type, deg: d.deg })}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition cursor-pointer ${
                          isSelected
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 border-neutral-900 dark:border-neutral-100 shadow-2xs font-semibold'
                            : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Gradient Color Stops */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Start Color */}
                <div className="bg-white dark:bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1.5">
                    Start Color
                  </span>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-8 h-8 rounded-lg relative overflow-hidden shrink-0 border border-neutral-200 dark:border-neutral-700 shadow-2xs cursor-pointer"
                      style={{
                        background:
                          'conic-gradient(from 90deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff, #ff0080, #ff0000)',
                      }}
                      title="Pick start color"
                    >
                      <div
                        className="absolute inset-1 rounded-md border border-white/40 shadow-xs"
                        style={{ backgroundColor: gradientFrom }}
                      />
                      <input
                        type="color"
                        value={gradientFrom}
                        onChange={(e) => handleUpdateCustomGradient({ from: e.target.value })}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        aria-label="Pick start color"
                      />
                    </div>
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-neutral-400 dark:text-neutral-500 font-bold">
                        #
                      </span>
                      <input
                        type="text"
                        value={gradientFrom.replace(/^#/, '')}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                          handleUpdateCustomGradient({ from: `#${val}` });
                        }}
                        placeholder="4F46E5"
                        maxLength={6}
                        className="w-full pl-6 pr-2 py-1 text-xs font-mono uppercase rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white"
                      />
                    </div>
                  </div>
                </div>

                {/* End Color */}
                <div className="bg-white dark:bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 block mb-1.5">
                    End Color
                  </span>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-8 h-8 rounded-lg relative overflow-hidden shrink-0 border border-neutral-200 dark:border-neutral-700 shadow-2xs cursor-pointer"
                      style={{
                        background:
                          'conic-gradient(from 90deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff, #ff0080, #ff0000)',
                      }}
                      title="Pick end color"
                    >
                      <div
                        className="absolute inset-1 rounded-md border border-white/40 shadow-xs"
                        style={{ backgroundColor: gradientTo }}
                      />
                      <input
                        type="color"
                        value={gradientTo}
                        onChange={(e) => handleUpdateCustomGradient({ to: e.target.value })}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        aria-label="Pick end color"
                      />
                    </div>
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-neutral-400 dark:text-neutral-500 font-bold">
                        #
                      </span>
                      <input
                        type="text"
                        value={gradientTo.replace(/^#/, '')}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                          handleUpdateCustomGradient({ to: `#${val}` });
                        }}
                        placeholder="06B6D4"
                        maxLength={6}
                        className="w-full pl-6 pr-2 py-1 text-xs font-mono uppercase rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Middle Color Stop Toggle */}
              <div className="bg-white dark:bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasGradientVia}
                      onChange={(e) => handleUpdateCustomGradient({ hasVia: e.target.checked })}
                      className="rounded text-gouni-primary focus:ring-gouni-primary"
                    />
                    Add Middle Color Stop (3-Color Gradient)
                  </label>
                </div>
                {hasGradientVia && (
                  <div className="mt-2 flex items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-700">
                    <div
                      className="w-8 h-8 rounded-lg relative overflow-hidden shrink-0 border border-neutral-200 dark:border-neutral-700 shadow-2xs cursor-pointer"
                      style={{
                        background:
                          'conic-gradient(from 90deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff, #ff0080, #ff0000)',
                      }}
                      title="Pick middle color stop"
                    >
                      <div
                        className="absolute inset-1 rounded-md border border-white/40 shadow-xs"
                        style={{ backgroundColor: gradientVia }}
                      />
                      <input
                        type="color"
                        value={gradientVia}
                        onChange={(e) => handleUpdateCustomGradient({ via: e.target.value })}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        aria-label="Pick middle color"
                      />
                    </div>
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-neutral-400 dark:text-neutral-500 font-bold">
                        #
                      </span>
                      <input
                        type="text"
                        value={gradientVia.replace(/^#/, '')}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                          handleUpdateCustomGradient({ via: `#${val}` });
                        }}
                        placeholder="EC4899"
                        maxLength={6}
                        className="w-full pl-6 pr-2 py-1 text-xs font-mono uppercase rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Aesthetic Starter Combos */}
              <div>
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block mb-1.5">
                  Curated Aesthetic Combos
                </span>
                <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {AESTHETIC_GRADIENT_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => handleApplyPalette(p)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 transition shadow-2xs cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                        style={{
                          background: `linear-gradient(135deg, ${p.from}, ${p.via || p.to}, ${p.to})`,
                        }}
                      />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Profile Accent Color with Color Wheel & HEX Input ── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <label className="text-xs font-bold text-neutral-900 dark:text-neutral-100">Profile Accent Color</label>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500">Customizes your avatar outline, profile card header line, and badges</p>
            </div>
            <div
              className="w-5 h-5 rounded-full border border-neutral-200 dark:border-neutral-700 shadow-2xs shrink-0"
              style={{ backgroundColor: customForm.accentColor }}
              title={`Selected accent: ${customForm.accentColor}`}
            />
          </div>

          <div className="bg-neutral-50 dark:bg-neutral-800/60 p-3.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 space-y-3">
            {/* Wheel Picker & Hex Input Bar */}
            <div className="flex items-center gap-2.5">
              {/* Visual Color Wheel Trigger */}
              <div
                className="w-9 h-9 rounded-xl relative overflow-hidden shrink-0 shadow-xs border border-neutral-300 dark:border-neutral-600 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                style={{
                  background:
                    'conic-gradient(from 90deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff, #ff0080, #ff0000)',
                }}
                title="Click to open Color Wheel"
              >
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-5 h-5 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center text-white">
                    <Pipette className="w-3 h-3" />
                  </div>
                </div>
                <input
                  type="color"
                  value={customForm.accentColor}
                  onChange={(e) => setCustomForm({ ...customForm, accentColor: e.target.value })}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  aria-label="Pick accent color with color wheel"
                />
              </div>

              {/* Hex Input */}
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-neutral-400 dark:text-neutral-500">
                  #
                </span>
                <input
                  type="text"
                  value={customForm.accentColor.replace(/^#/, '')}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                    setCustomForm({ ...customForm, accentColor: `#${val}` });
                  }}
                  placeholder="1E3A8A"
                  maxLength={6}
                  className="w-full pl-7 pr-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/20"
                />
              </div>

              <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Palette className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                Color Wheel
              </span>
            </div>

            {/* Curated Swatches Row */}
            <div>
              <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-1.5">
                Curated Swatches
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {PROFILE_ACCENT_COLORS.map((c) => {
                  const isSelected =
                    customForm.accentColor.toLowerCase() === c.value.toLowerCase();
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setCustomForm({ ...customForm, accentColor: c.value })}
                      className={`w-7 h-7 rounded-xl transition flex items-center justify-center border border-black/10 dark:border-white/10 shadow-2xs cursor-pointer ${
                        isSelected
                          ? 'scale-115 ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-neutral-900'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    >
                      {isSelected && (
                        <Check className="w-3 h-3 text-white drop-shadow-sm" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Department & Academic Level */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Department
            </label>
            <input
              type="text"
              value={customForm.department}
              onChange={(e) => setCustomForm({ ...customForm, department: e.target.value })}
              placeholder="e.g. Computer Science"
              className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm focus:ring-2 focus:ring-gouni-primary/20 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Level
            </label>
            <select
              value={customForm.academicLevel}
              onChange={(e) => setCustomForm({ ...customForm, academicLevel: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-gouni-primary/20 outline-none"
            >
              <option value="">Select Level</option>
              {ACADEMIC_LEVELS.map(lvl => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Bio */}
        <div>
          <div className="flex justify-between mb-1.5">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">About Me (Bio)</label>
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500">{customForm.bio.length}/160</span>
          </div>
          <textarea
            rows={3}
            maxLength={160}
            value={customForm.bio}
            onChange={(e) => setCustomForm({ ...customForm, bio: e.target.value })}
            placeholder="Tell the community what you're building or studying..."
            className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-xl text-sm resize-none focus:ring-2 focus:ring-gouni-primary/20 outline-none"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => setShowCustomizeModal(false)}
            className="flex-1 px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={savingProfile}
            className="flex-1 px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 rounded-xl text-sm font-medium transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </motion.div>
        </motion.div>
  );
}
