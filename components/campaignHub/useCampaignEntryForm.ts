import { useEffect, useState } from 'react';
import type { Campaign } from '../../shared/campaigns';
import { checkTeam, isHttpsUrl, parseChangeUrls, type CampaignRole } from '../../shared/campaignTeams';
import { submitCampaignDesign } from '../../services/firestoreService';
import { validateCampaignRepo } from '../../services/xpClient';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../Toast';
import type { CampaignHubTab } from '../CampaignBanner';
import type { CampaignProgress } from './useCampaignProgress';

export interface TeammateRow {
  handle: string;
  role: CampaignRole;
}

/** One empty row per teammate the campaign needs, starting with the developer. */
const emptyTeam = (minTeamSize: number): TeammateRow[] =>
  Array.from({ length: Math.max(1, minTeamSize - 1) }, (_, i) => ({ handle: '', role: i === 0 ? 'frontend' : 'other' }));

/** The entry form on the Upload tab: checking the repo and submitting. */
export function useCampaignEntryForm(
  campaign: Campaign | null,
  { phase, isCampaignUnlocked, minXp }: CampaignProgress,
  onRequireAuth: () => void,
  setActiveTab: (tab: CampaignHubTab) => void
) {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  // Campaign Submission Form state
  const [teamSize, setTeamSize] = useState<'solo' | 'duo'>('solo');
  const [partnerUsername, setPartnerUsername] = useState('');
  const isTeam = campaign?.teamMode === 'team';
  const [myRole, setMyRole] = useState<CampaignRole>('designer');
  const [teammates, setTeammates] = useState<TeammateRow[]>(() => emptyTeam(campaign?.minTeamSize ?? 2));
  const [appUrl, setAppUrl] = useState('');
  const [changesText, setChangesText] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [figmaUrl, setFigmaUrl] = useState('');
  const [pitchSummary, setPitchSummary] = useState('');
  const [validatingRepo, setValidatingRepo] = useState(false);
  const [repoValidationInfo, setRepoValidationInfo] = useState<{
    valid: boolean;
    wordCount: number;
    repoFullName: string;
  } | null>(null);
  const [submittingDesign, setSubmittingDesign] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // A different campaign can need a different number of people.
  useEffect(() => {
    setTeammates(emptyTeam(campaign?.minTeamSize ?? 2));
  }, [campaign?.id, campaign?.minTeamSize]);

  const handleValidateRepo = async () => {
    setFormError(null);
    setRepoValidationInfo(null);
    if (!campaign) return;
    if (!repoUrl.trim() || !figmaUrl.trim()) {
      setFormError(`Please enter both your GitHub repository URL and your ${campaign.linkLabel} first.`);
      return;
    }

    setValidatingRepo(true);
    try {
      const res = await validateCampaignRepo(campaign.id, repoUrl.trim(), figmaUrl.trim());
      setRepoValidationInfo({
        valid: res.valid,
        wordCount: res.wordCount,
        repoFullName: res.repoFullName,
      });
      toast(`Verified ${res.repoFullName} (${res.wordCount}-word README pitch)!`, 'success');
    } catch (err: any) {
      setFormError(err?.message || 'Repository validation failed.');
    } finally {
      setValidatingRepo(false);
    }
  };

  const handleSubmitCampaignDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onRequireAuth();
      return;
    }
    setFormError(null);
    if (!campaign) return;

    if (phase !== 'open' && !profile.isAdmin) {
      setFormError(`${campaign.title} is not taking entries right now.`);
      return;
    }
    if (!isCampaignUnlocked) {
      setFormError(`You need at least ${minXp} XP to enter ${campaign.title}.`);
      return;
    }

    if (!repoUrl.trim()) {
      setFormError('Please enter your public GitHub repository URL.');
      return;
    }
    if (!figmaUrl.trim()) {
      setFormError(`Please enter your ${campaign.linkLabel}.`);
      return;
    }
    if (!pitchSummary.trim() || pitchSummary.trim().length < 30) {
      setFormError('Please provide a short pitch summary (at least 30 characters) for the showcase card.');
      return;
    }
    if (isTeam) {
      if (teammates.some((t) => !t.handle.trim())) {
        setFormError('Enter each teammate’s GoBoard handle, or remove the empty row.');
        return;
      }
      const teamProblem = checkTeam(
        [
          { uid: user.uid, role: myRole },
          ...teammates.map((t) => ({ uid: `@${t.handle.trim().replace(/^@/, '').toLowerCase()}`, role: t.role })),
        ],
        campaign
      );
      if (teamProblem) {
        setFormError(teamProblem);
        return;
      }
    }
    if (campaign.needsAppUrl && !isHttpsUrl(appUrl)) {
      setFormError('Enter the https link to your working app.');
      return;
    }
    let changeUrls: string[] = [];
    if (campaign.maxChanges > 0) {
      const changes = parseChangeUrls(changesText, repoUrl, campaign.maxChanges);
      if (changes.error) {
        setFormError(changes.error);
        return;
      }
      changeUrls = changes.urls;
    }
    if (!isTeam && teamSize === 'duo' && !partnerUsername.trim()) {
      setFormError('Please enter your duo partner’s @username or display name.');
      return;
    }

    setSubmittingDesign(true);
    try {
      // Ensure repo + README pitch passes server validation
      const validation = await validateCampaignRepo(campaign.id, repoUrl.trim(), figmaUrl.trim());
      setRepoValidationInfo({
        valid: validation.valid,
        wordCount: validation.wordCount,
        repoFullName: validation.repoFullName,
      });

      await submitCampaignDesign({
        campaign,
        authorUid: user.uid,
        displayName: profile.displayName || user.displayName || 'Student',
        authorPhotoURL: profile.photoURL || user.photoURL || null,
        teamSize,
        partnerUsername: teamSize === 'duo' ? partnerUsername.trim() : undefined,
        authorHandle: profile.handle || null,
        authorRole: myRole,
        teammates: isTeam ? teammates : undefined,
        repoUrl: repoUrl.trim(),
        figmaUrl: figmaUrl.trim(),
        appUrl: appUrl.trim(),
        changeUrls,
        pitchSummary: pitchSummary.trim(),
      });

      toast('Entry submitted! Admins will review it shortly.', 'success');
      setRepoUrl('');
      setFigmaUrl('');
      setPitchSummary('');
      setPartnerUsername('');
      setTeammates(emptyTeam(campaign.minTeamSize));
      setAppUrl('');
      setChangesText('');
      setRepoValidationInfo(null);
      setActiveTab('submissions');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to submit your entry.');
    } finally {
      setSubmittingDesign(false);
    }
  };

  return {
    teamSize,
    setTeamSize,
    partnerUsername,
    setPartnerUsername,
    myRole,
    setMyRole,
    teammates,
    setTeammates,
    appUrl,
    setAppUrl,
    changesText,
    setChangesText,
    repoUrl,
    setRepoUrl,
    figmaUrl,
    setFigmaUrl,
    pitchSummary,
    setPitchSummary,
    validatingRepo,
    repoValidationInfo,
    setRepoValidationInfo,
    submittingDesign,
    formError,
    setFormError,
    handleValidateRepo,
    handleSubmitCampaignDesign,
  };
}
