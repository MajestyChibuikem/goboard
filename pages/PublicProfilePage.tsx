import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LIT_CLUB_LIVE } from '../shared/featureFlags';
import {
  Trophy,
  Code2,
  Zap,
  ShieldCheck,
  Flame,
  Sparkles,
  GraduationCap,
  Calendar,
  Github,
  GitFork,
  GitCommit,
  Star,
  ExternalLink,
  CheckCircle2,
  Pin,
  Clock,
  Link2,
  Download,
  Pencil,
  BookOpen,
  Award,
  ArrowLeft,
} from 'lucide-react';
import {
  getUserProfile,
  getUserApprovedProjects,
  getUserContributedProjects,
  getUserApprovedWritings,
  resolveProfileUid,
  claimHandle,
} from '../services/firestoreService';
import { getRank, RANK_EMOJIS, cleanOldFirebaseUrl, formatTimeAgo } from '../services/utils';
import { getEffectiveStreak, useAuth } from '../contexts/AuthContext';
import { Project, Writing, GitHubProfileData, StudentVerificationStatus } from '../types';
import { DISCORD_BANNER_PRESETS, GITHUB_LANGUAGE_COLORS } from '../constants';
import { ACTIVE_QUESTS } from '../shared/questsConfig';
import { normalizeHandle } from '../shared/handles';
import { HandlePicker, HandleStatus } from '../components/HandlePicker';
import { Button } from '../components/Button';
import { BadgeIcon } from '../components/BadgeIcon';
import { BADGES, sortBadges, type AwardedBadge, type BadgeId } from '../shared/badges';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../utils/usePageTitle';

interface PublicProfile {
  uid: string;
  handle: string | null;
  handleLocked: boolean;
  displayName: string;
  photoURL: string | null;
  xp: number;
  rank: string;
  streakDays: number;
  joinedAt: any;
  verificationStatus: StudentVerificationStatus;
  totalGoCoinsEarned: number;
  bannerPreset: string;
  bannerUrl: string | null;
  bannerCustomGradient: string | null;
  bio: string;
  department: string;
  academicLevel: string;
  accentColor: string;
  githubProfile: GitHubProfileData | null;
  completedQuests: string[];
  badges: AwardedBadge[];
}

function toProfile(uid: string, d: any): PublicProfile {
  const xp = d.xp || 0;
  return {
    uid,
    handle: d.handle || null,
    handleLocked: d.handleLocked === true,
    displayName: d.displayName || 'Student',
    photoURL: cleanOldFirebaseUrl(d.photoURL) || null,
    xp,
    rank: getRank(xp),
    streakDays: getEffectiveStreak(d.streakDays || 0, d.lastLoginDate),
    joinedAt: d.joinedAt,
    verificationStatus: d.verificationStatus || 'none',
    totalGoCoinsEarned: d.totalGoCoinsEarned || 0,
    bannerPreset: d.bannerPreset || 'gradient-blue',
    bannerUrl: cleanOldFirebaseUrl(d.bannerUrl) || null,
    bannerCustomGradient: d.bannerCustomGradient || null,
    bio: d.bio || '',
    department: d.department || '',
    academicLevel: d.academicLevel || '',
    accentColor: d.accentColor || '#1e3a8a',
    githubProfile: d.githubProfile || null,
    completedQuests: Array.isArray(d.completedQuests) ? d.completedQuests : [],
    badges: Array.isArray(d.badges) ? d.badges : [],
  };
}

function formatJoinDate(joinedAt: any): string {
  let date: Date | null = null;
  if (joinedAt?.toDate) date = joinedAt.toDate();
  else if (joinedAt && typeof joinedAt === 'object' && 'seconds' in joinedAt) date = new Date(joinedAt.seconds * 1000);
  else if (typeof joinedAt === 'string') date = new Date(joinedAt);
  if (!date || isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function setMeta(name: string, content: string, attr: 'name' | 'property' = 'name') {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.content = content;
}

const PublicProfilePage: React.FC = () => {
  // Placeholder until the profile loads; the effect below sets the real title.
  usePageTitle('Profile');
  const { handle: param = '' } = useParams();
  const navigate = useNavigate();
  const { user, updateLocalProfile } = useAuth();
  const { toast } = useToast();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [contributed, setContributed] = useState<Project[]>([]);
  const [writings, setWritings] = useState<Writing[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');

  // Own-profile handle claim (for people whose handle was auto-assigned or missing)
  const [newHandle, setNewHandle] = useState('');
  const [newHandleStatus, setNewHandleStatus] = useState<HandleStatus>('idle');
  const [savingHandle, setSavingHandle] = useState(false);
  // Set right after a successful claim so the reload for the new URL can't
  // overwrite it with a stale read (and bounce back to the old handle).
  const justClaimedRef = useRef<string | null>(null);

  useEffect(() => {
    if (justClaimedRef.current && justClaimedRef.current === param) {
      // We just saved this handle and already updated the page; no reload needed.
      justClaimedRef.current = null;
      return;
    }
    let cancelled = false;
    setStatus('loading');
    (async () => {
      try {
        const uid = await resolveProfileUid(param);
        if (!uid) {
          if (!cancelled) setStatus('missing');
          return;
        }
        const [data, own, contrib, posts] = await Promise.all([
          getUserProfile(uid),
          getUserApprovedProjects(uid),
          getUserContributedProjects(uid),
          getUserApprovedWritings(uid),
        ]);
        if (cancelled) return;
        if (!data) {
          setStatus('missing');
          return;
        }
        const p = toProfile(uid, data);
        setProfile(p);
        setProjects(own);
        setContributed(contrib.filter((c) => c.authorUid !== uid));
        setWritings(posts);
        setNewHandle(p.handle || '');
        setStatus('ready');

        // Visited by uid (or old casing) but they have a handle: show the canonical URL.
        if (p.handle && param !== p.handle) {
          navigate(`/u/${p.handle}`, { replace: true });
        }
      } catch (err) {
        console.error('Failed to load profile:', err);
        if (!cancelled) setStatus('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  const profileUrl = useMemo(() => {
    const key = profile?.handle || profile?.uid || param;
    return `${window.location.origin}/u/${key}`;
  }, [profile, param]);

  // Title and share tags for in-app navigation (crawlers get these from the server render).
  useEffect(() => {
    if (!profile) return;
    const title = `${profile.displayName}${profile.handle ? ` (@${profile.handle})` : ''} · GoBoard`;
    const desc =
      profile.bio ||
      `${[profile.department, profile.academicLevel].filter(Boolean).join(', ') || 'Student builder'} on GoBoard. ${projects.length} project${projects.length === 1 ? '' : 's'}, ${profile.xp.toLocaleString()} XP.`;
    document.title = title;
    setMeta('description', desc);
    setMeta('og:title', title, 'property');
    setMeta('og:description', desc, 'property');
    setMeta('og:url', profileUrl, 'property');
  }, [profile, projects.length, profileUrl]);

  // QR code for the printed / PDF portfolio, so a paper copy links back to the live page.
  // The library is loaded only here, after the page has rendered.
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    import('qrcode')
      .then((QR) => QR.toDataURL(profileUrl, { margin: 1, width: 192, errorCorrectionLevel: 'M' }))
      .then((url) => !cancelled && setQrDataUrl(url))
      .catch(() => !cancelled && setQrDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [profile, profileUrl]);

  const isOwn = !!user && !!profile && user.uid === profile.uid;
  const canChooseHandle = isOwn && !profile?.handleLocked;

  const handleDirty = !!profile && normalizeHandle(newHandle) !== (profile.handle || '');

  const copyLink = async () => {
    if (canChooseHandle && handleDirty) {
      toast(`Save your new handle first. This link still uses ${profile?.handle ? `@${profile.handle}` : 'your old address'}.`, 'info');
    }
    try {
      await navigator.clipboard.writeText(profileUrl);
      toast('Profile link copied!', 'success');
    } catch {
      toast(profileUrl, 'info');
    }
  };

  const saveHandle = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (savingHandle || newHandleStatus !== 'available') return;
    setSavingHandle(true);
    try {
      const claimed = await claimHandle(normalizeHandle(newHandle));
      updateLocalProfile({ handle: claimed, handleLocked: true });
      setProfile((p) => (p ? { ...p, handle: claimed, handleLocked: true } : p));
      setNewHandle(claimed);
      toast(`Saved! Your profile is now at /u/${claimed}`, 'success');
      if (param !== claimed) {
        justClaimedRef.current = claimed;
        navigate(`/u/${claimed}`, { replace: true });
      }
    } catch (err: any) {
      toast(err?.message || 'Could not save your handle.', 'error');
    } finally {
      setSavingHandle(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-neutral-200 dark:border-neutral-700 border-t-neutral-800 dark:border-t-neutral-200 rounded-full animate-spin" />
        <span className="text-sm text-neutral-400">Loading profile...</span>
      </div>
    );
  }

  if (status === 'missing' || !profile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-center px-4">
        <p className="text-lg font-semibold text-neutral-800 dark:text-neutral-200">No student found at /u/{param}</p>
        <p className="text-sm text-neutral-500">Check the link, or browse projects to find who you're looking for.</p>
        <Link to="/browse" className="text-sm font-semibold text-gouni-primary dark:text-blue-400 underline underline-offset-2">
          Browse projects
        </Link>
      </div>
    );
  }

  const banner = DISCORD_BANNER_PRESETS[profile.bannerPreset] || DISCORD_BANNER_PRESETS['gradient-blue'];
  const accent = profile.accentColor;
  const gh = profile.githubProfile;
  const quests = ACTIVE_QUESTS.filter((q) => profile.completedQuests.includes(q.id));

  return (
    <div className="max-w-5xl mx-auto pb-16">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/browse'))}
        className="no-print inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {/* Own profile, handle not chosen yet */}
      {canChooseHandle && (
        <div className="no-print mb-5 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200 mb-1">
            {profile.handle ? `We picked @${profile.handle} for you. Keep it or choose your own.` : 'Choose your profile handle'}
          </p>
          <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mb-3">
            This is your permanent link to share with recruiters and classmates.
          </p>
          <form onSubmit={saveHandle} className="flex flex-col sm:flex-row sm:items-start gap-3">
            <div className="flex-1">
              <HandlePicker
                value={newHandle}
                onChange={setNewHandle}
                onStatusChange={setNewHandleStatus}
                myUid={user?.uid}
                label="Handle"
              />
            </div>
            <Button
              variant="primary"
              className="rounded-xl sm:mt-6"
              type="submit"
              isLoading={savingHandle}
              disabled={newHandleStatus !== 'available'}
            >
              {handleDirty || !profile.handle ? 'Save handle' : `Keep @${profile.handle}`}
            </Button>
          </form>
          {handleDirty && newHandleStatus === 'available' && (
            <p className="text-xs font-medium text-amber-900 dark:text-amber-200 mt-2">
              Not saved yet. Click Save handle (or press Enter) to make @{normalizeHandle(newHandle)} yours.
            </p>
          )}
        </div>
      )}

      {/* Header card */}
      <div className="print-card rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
        <div
          className={`no-print relative h-36 sm:h-48 w-full overflow-hidden ${!profile.bannerUrl && !profile.bannerCustomGradient ? banner.className : 'bg-neutral-900'}`}
          style={profile.bannerCustomGradient && !profile.bannerUrl ? { background: profile.bannerCustomGradient } : undefined}
        >
          {profile.bannerUrl && <img src={profile.bannerUrl} alt="" className="w-full h-full object-cover" />}
        </div>

        <div className="px-5 sm:px-8 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 print:mt-4 mb-4 relative z-10">
            <div className="relative shrink-0 w-fit">
              <div className="w-24 h-24 rounded-2xl p-1 bg-white dark:bg-neutral-900 shadow-md" style={{ boxShadow: `0 0 0 2px ${accent}25` }}>
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="w-[88px] h-[88px] rounded-xl object-cover" />
                ) : (
                  <div className="w-[88px] h-[88px] rounded-xl flex items-center justify-center text-white font-bold text-3xl" style={{ backgroundColor: accent }}>
                    {profile.displayName[0]?.toUpperCase() || 'S'}
                  </div>
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-white dark:bg-neutral-800 shadow-xs border border-neutral-200 dark:border-neutral-700 flex items-center justify-center" title={profile.rank}>
                {RANK_EMOJIS[profile.rank] || '🎓'}
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" className="rounded-xl border border-neutral-200 dark:border-neutral-700" onClick={copyLink}>
                <Link2 className="w-4 h-4 mr-1.5" /> Copy link
              </Button>
              <Button variant="ghost" size="sm" className="rounded-xl border border-neutral-200 dark:border-neutral-700" onClick={() => window.print()}>
                <Download className="w-4 h-4 mr-1.5" /> Download PDF
              </Button>
              {isOwn && (
                <Button variant="primary" size="sm" className="rounded-xl" onClick={() => navigate('/profile')}>
                  <Pencil className="w-4 h-4 mr-1.5" /> Edit profile
                </Button>
              )}
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">{profile.displayName}</h1>
          {profile.handle && <p className="text-sm text-neutral-500 dark:text-neutral-400">@{profile.handle}</p>}
          <div className="print-only mt-1">
            <div className="flex items-center gap-3">
              {qrDataUrl && <img src={qrDataUrl} alt="QR code linking to this profile" className="w-20 h-20" />}
              <p className="text-xs text-neutral-500">
                {qrDataUrl ? 'Scan for the live profile:' : 'Live profile:'}
                <br />
                {profileUrl}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-xs text-neutral-500 dark:text-neutral-400">
            {(profile.department || profile.academicLevel) && (
              <span className="inline-flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-300">
                <GraduationCap className="w-3.5 h-3.5" />
                {[profile.department, profile.academicLevel].filter(Boolean).join(' • ')}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Member since {formatJoinDate(profile.joinedAt)}
            </span>
            {profile.verificationStatus === 'verified' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Student
              </span>
            )}
            {profile.streakDays >= 2 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
                <Flame className="w-3.5 h-3.5" /> {profile.streakDays}d streak
              </span>
            )}
            {profile.totalGoCoinsEarned > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                <Sparkles className="w-3.5 h-3.5" /> Season 1
              </span>
            )}
          </div>

          {profile.bio && <p className="mt-4 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed max-w-2xl">{profile.bio}</p>}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            {[
              { icon: <Zap className="w-4 h-4 text-amber-500" />, label: 'XP', value: profile.xp.toLocaleString() },
              { icon: <Trophy className="w-4 h-4 text-blue-600 dark:text-blue-400" />, label: 'Rank', value: profile.rank },
              { icon: <Code2 className="w-4 h-4 text-neutral-500" />, label: 'Projects', value: String(projects.length) },
              { icon: <Award className="w-4 h-4 text-emerald-500" />, label: 'Quests', value: String(quests.length) },
            ].map((s) => (
              <div key={s.label} className="print-card rounded-2xl p-3.5 bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center gap-1.5 mb-1">
                  {s.icon}
                  <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">{s.label}</span>
                </div>
                <div className="text-lg font-bold leading-snug text-neutral-900 dark:text-white break-words">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="print-grid-1 grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-6">
          <section>
            <h2 className="text-sm font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Code2 className="w-4 h-4" /> Projects ({projects.length})
            </h2>
            {projects.length > 0 ? (
              <div className="print-grid-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {projects.map((p) => (
                  <ProjectTile key={p.id} project={p} />
                ))}
              </div>
            ) : (
              <EmptyNote text="No approved projects yet." />
            )}
          </section>

          {contributed.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <GitFork className="w-4 h-4" /> Open-source contributions ({contributed.length})
              </h2>
              <div className="print-grid-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {contributed.map((p) => (
                  <ProjectTile key={p.id} project={p} byline={`By ${p.displayName || p.studentName}`} />
                ))}
              </div>
            </section>
          )}

          {LIT_CLUB_LIVE && writings.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" /> Writing ({writings.length})
              </h2>
              <div className="space-y-2">
                {writings.map((w) => (
                  <Link
                    key={w.id}
                    to={`/writing/${w.id}`}
                    className="print-card block p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                  >
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">{w.title}</p>
                    <p className="text-xs text-neutral-500 capitalize mt-0.5">{w.genre.replace('-', ' ')}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <BadgeShelf badges={profile.badges} showLocked={isOwn} />
          {quests.length > 0 && (
            <section className="print-card p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              <h2 className="text-sm font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Quests completed
              </h2>
              <ul className="space-y-2">
                {quests.map((q) => (
                  <li key={q.id} className="flex items-center gap-2 text-sm text-neutral-800 dark:text-neutral-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> {q.title}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {gh && (
            <section className="print-card print-plain p-4 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-800 text-white space-y-3">
              <div className="flex items-center justify-between gap-2">
                <a href={gh.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-bold hover:text-emerald-300">
                  <Github className="w-4 h-4" /> @{gh.displayUsername || gh.username}
                  {gh.isVerifiedOAuth && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                  <ExternalLink className="no-print w-3 h-3 text-neutral-400" />
                </a>
                <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full">
                  {gh.activeCodingDays30d || 0}d active (30d)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <GhStat icon={<GitCommit className="w-3.5 h-3.5 text-emerald-400" />} value={gh.recentCommits30d || 0} label="30d commits" />
                <GhStat value={gh.publicRepos || 0} label="Repos" />
                <GhStat icon={<Star className="w-3 h-3 text-amber-400" />} value={gh.totalStars || 0} label="Stars" />
              </div>
              {gh.topLanguages && gh.topLanguages.length > 0 && (
                <div className="flex flex-wrap gap-2.5 text-[11px] text-neutral-300">
                  {gh.topLanguages.slice(0, 5).map((lang) => (
                    <span key={lang.name} className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: GITHUB_LANGUAGE_COLORS[lang.name] || '#94a3b8' }} />
                      {lang.name} {lang.percentage}%
                    </span>
                  ))}
                </div>
              )}
              {gh.topRepos && gh.topRepos.length > 0 && (
                <div className="pt-2.5 border-t border-white/10 space-y-2">
                  <div className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Pin className="w-3 h-3 text-indigo-400" /> Pinned & active repositories
                  </div>
                  {gh.topRepos.slice(0, 4).map((repo) => (
                    <a key={repo.id} href={repo.htmlUrl} target="_blank" rel="noopener noreferrer" className="block p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10">
                      <div className="text-xs font-bold truncate">{repo.name}</div>
                      {repo.description && <p className="text-[11px] text-neutral-300 line-clamp-1">{repo.description}</p>}
                      <div className="flex items-center gap-2.5 text-[10px] text-neutral-400 mt-1">
                        {repo.language && <span>{repo.language}</span>}
                        {repo.pushedAt && (
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> {formatTimeAgo(repo.pushedAt)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 text-amber-400" /> {repo.stargazersCount}
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

const BadgeShelf: React.FC<{ badges: AwardedBadge[]; showLocked: boolean }> = ({ badges, showLocked }) => {
  const earned = sortBadges(badges);
  const earnedIds = new Set(earned.map((b) => b.id));
  const locked = showLocked
    ? (Object.keys(BADGES) as BadgeId[]).filter((id) => !earnedIds.has(id)).sort((a, b) => BADGES[b].weight - BADGES[a].weight)
    : [];
  if (earned.length === 0 && locked.length === 0) return null;
  return (
    <section className="print-card p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <h2 className="text-sm font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
        <Trophy className="w-4 h-4" /> Badges ({earned.length})
      </h2>
      {earned.length > 0 && (
        <ul className="space-y-2.5">
          {earned.map((b) => (
            <li key={b.id} className="flex items-center gap-3">
              <BadgeIcon id={b.id} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                  {BADGES[b.id].name}
                  {b.note && <span className="font-normal text-neutral-500"> · {b.note}</span>}
                </p>
                <p className="text-xs text-neutral-500">{BADGES[b.id].description}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {locked.length > 0 && (
        <div className="no-print mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800">
          <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-2">Still to earn</p>
          <div className="flex flex-wrap gap-2">
            {locked.map((id) => (
              <BadgeIcon key={id} id={id} size="sm" muted />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

const GhStat: React.FC<{ icon?: React.ReactNode; value: number; label: string }> = ({ icon, value, label }) => (
  <div className="bg-white/10 rounded-xl py-2 px-2">
    <div className="text-sm font-extrabold flex items-center justify-center gap-1">
      {icon}
      {value}
    </div>
    <div className="text-[10px] text-neutral-300">{label}</div>
  </div>
);

const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <div className="text-center py-8 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 text-sm text-neutral-400">{text}</div>
);

const ProjectTile: React.FC<{ project: Project; byline?: string }> = ({ project, byline }) => (
  <Link
    to={`/project/${project.slug || project.id}`}
    className="print-card p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors flex items-center gap-3 group"
  >
    {project.imageUrl ? (
      <img src={project.imageUrl} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0 border border-neutral-200 dark:border-neutral-700" />
    ) : (
      <div className="w-14 h-14 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0 flex items-center justify-center">
        <Code2 className="w-5 h-5 text-neutral-400" />
      </div>
    )}
    <div className="min-w-0">
      <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate group-hover:text-gouni-primary">{project.title}</p>
      <p className="text-xs text-neutral-500 truncate">{byline || project.category}</p>
      {project.repoUrl && <p className="print-only text-[10px] text-neutral-500 break-all">{project.repoUrl}</p>}
    </div>
  </Link>
);

export default PublicProfilePage;
