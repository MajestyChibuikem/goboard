// The app's database functions. Their code is in services/firestore/ and loads in the
// background with the database library (see dataLoader.ts), so it isn't part of the
// first download. Each function here has the same signature as the one it stands for:
// - functions that return a promise wait for the code to load, then run;
// - listeners start once it has loaded; the stop function they return works at any time.
import type * as Data from './firestore/all';
import { loadData } from './dataLoader';

// These don't need the database library, so they're available straight away.
export {
  DEFAULT_CAMPAIGN_CONFIG,
  normalizeCampaignConfig,
  normalizeCourseCode,
  parseMentions,
  projectFromData,
  sanitizeFirestoreData,
} from './firestore/plain';
export type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope, ProjectVoterInfo } from './firestore/all';
type DataModule = typeof Data;

function whenLoaded<K extends keyof DataModule>(name: K): DataModule[K] {
  return ((...args: unknown[]) =>
    loadData().then((data) => (data[name] as (...a: unknown[]) => unknown)(...args))) as DataModule[K];
}

/**
 * A listener that starts once the code has loaded. If the code can't load, the
 * listener's error callback (argument `errorArg`, when it has one) is told.
 */
function listenWhenLoaded<K extends keyof DataModule>(name: K, errorArg?: number): DataModule[K] {
  return ((...args: unknown[]) => {
    let stop: (() => void) | undefined;
    let stopped = false;
    loadData().then(
      (data) => {
        if (!stopped) stop = (data[name] as (...a: unknown[]) => () => void)(...args);
      },
      (err) => {
        console.error(`Could not load the database code for ${String(name)}:`, err);
        const onError = errorArg === undefined ? undefined : args[errorArg];
        if (!stopped && typeof onError === 'function') onError(err);
      }
    );
    return () => {
      stopped = true;
      stop?.();
    };
  }) as DataModule[K];
}

// Listeners
export const subscribeToCampaignConfig = listenWhenLoaded('subscribeToCampaignConfig');
export const subscribeToCampaignSubmissions = listenWhenLoaded('subscribeToCampaignSubmissions');
export const subscribeToCampaigns = listenWhenLoaded('subscribeToCampaigns');
export const subscribeToCampaignQualifiers = listenWhenLoaded('subscribeToCampaignQualifiers', 2);
export const subscribeToCampaignScores = listenWhenLoaded('subscribeToCampaignScores', 2);
export const subscribeToCampaignTeamBoard = listenWhenLoaded('subscribeToCampaignTeamBoard', 2);
export const subscribeToCourseBounties = listenWhenLoaded('subscribeToCourseBounties');
export const subscribeToExamPapers = listenWhenLoaded('subscribeToExamPapers');
export const subscribeToMyCampaignTeam = listenWhenLoaded('subscribeToMyCampaignTeam', 3);
export const subscribeToPayoutHistory = listenWhenLoaded('subscribeToPayoutHistory');
export const subscribeToPendingProjects = listenWhenLoaded('subscribeToPendingProjects', 1);
export const subscribeToPendingVerifications = listenWhenLoaded('subscribeToPendingVerifications');
export const subscribeToPendingWritings = listenWhenLoaded('subscribeToPendingWritings');
export const subscribeToProjects = listenWhenLoaded('subscribeToProjects', 4);
export const subscribeToTopGitHubBuilders = listenWhenLoaded('subscribeToTopGitHubBuilders');
export const subscribeToUserExamPapers = listenWhenLoaded('subscribeToUserExamPapers');
export const subscribeToUserFavorites = listenWhenLoaded('subscribeToUserFavorites');
export const subscribeToUserLitVotes = listenWhenLoaded('subscribeToUserLitVotes');
export const subscribeToUserNotifications = listenWhenLoaded('subscribeToUserNotifications', 2);
export const subscribeToUserPrivateDetails = listenWhenLoaded('subscribeToUserPrivateDetails');
export const subscribeToUserVotes = listenWhenLoaded('subscribeToUserVotes');
export const subscribeToUsersWithGoCoins = listenWhenLoaded('subscribeToUsersWithGoCoins');
export const subscribeToWritings = listenWhenLoaded('subscribeToWritings');

// Everything else returns a promise
export const addComment = whenLoaded('addComment');
export const addProjectUpdate = whenLoaded('addProjectUpdate');
export const addWritingComment = whenLoaded('addWritingComment');
export const approveCampaignSubmission = whenLoaded('approveCampaignSubmission');
export const approveProject = whenLoaded('approveProject');
export const approveWriting = whenLoaded('approveWriting');
export const awardCommentXP = whenLoaded('awardCommentXP');
export const canPostUpdate = whenLoaded('canPostUpdate');
export const checkProjectAvailability = whenLoaded('checkProjectAvailability');
export const claimHandle = whenLoaded('claimHandle');
export const countCampaignEntries = whenLoaded('countCampaignEntries');
export const createNotification = whenLoaded('createNotification');
export const createProject = whenLoaded('createProject');
export const createWriting = whenLoaded('createWriting');
export const deleteCampaign = whenLoaded('deleteCampaign');
export const deleteExpiredNotifications = whenLoaded('deleteExpiredNotifications');
export const deleteProject = whenLoaded('deleteProject');
export const deleteWriting = whenLoaded('deleteWriting');
export const disconnectUserGitHubProfile = whenLoaded('disconnectUserGitHubProfile');
export const fetchLeaderboardPage = whenLoaded('fetchLeaderboardPage');
export const findUserByDisplayName = whenLoaded('findUserByDisplayName');
export const getBoardNotice = whenLoaded('getBoardNotice');
export const getCampaignConfig = whenLoaded('getCampaignConfig');
export const getLeaderboardRank = whenLoaded('getLeaderboardRank');
export const getPioneers = whenLoaded('getPioneers');
export const getProjectById = whenLoaded('getProjectById');
export const getProjectBySlugOrId = whenLoaded('getProjectBySlugOrId');
export const getProjectVoters = whenLoaded('getProjectVoters');
export const getTopUsersByXP = whenLoaded('getTopUsersByXP');
export const getUserApprovedProjects = whenLoaded('getUserApprovedProjects');
export const getUserApprovedWritings = whenLoaded('getUserApprovedWritings');
export const getUserContributedProjects = whenLoaded('getUserContributedProjects');
export const getUserFavorites = whenLoaded('getUserFavorites');
export const getUserPrivateDetails = whenLoaded('getUserPrivateDetails');
export const getUserProfile = whenLoaded('getUserProfile');
export const getUserProjects = whenLoaded('getUserProjects');
export const getUserVotes = whenLoaded('getUserVotes');
export const getWritingById = whenLoaded('getWritingById');
export const isHandleAvailable = whenLoaded('isHandleAvailable');
export const isProjectTitleTaken = whenLoaded('isProjectTitleTaken');
export const markCampaignSubmissionWinner = whenLoaded('markCampaignSubmissionWinner');
export const markNotificationAsViewed = whenLoaded('markNotificationAsViewed');
export const markStudentAsPaid = whenLoaded('markStudentAsPaid');
export const matchGitHubContributorsToUsers = whenLoaded('matchGitHubContributorsToUsers');
export const notifyAuthorOfPullRequest = whenLoaded('notifyAuthorOfPullRequest');
export const rejectCampaignSubmission = whenLoaded('rejectCampaignSubmission');
export const rejectCoursePaper = whenLoaded('rejectCoursePaper');
export const rejectProject = whenLoaded('rejectProject');
export const rejectWriting = whenLoaded('rejectWriting');
export const requestCollaboration = whenLoaded('requestCollaboration');
export const resetDatabase = whenLoaded('resetDatabase');
export const resolveProfileUid = whenLoaded('resolveProfileUid');
export const restoreProject = whenLoaded('restoreProject');
export const restoreWriting = whenLoaded('restoreWriting');
export const resubmitProject = whenLoaded('resubmitProject');
export const saveCampaign = whenLoaded('saveCampaign');
export const saveOnboardingDraftFields = whenLoaded('saveOnboardingDraftFields');
export const saveUserGitHubProfile = whenLoaded('saveUserGitHubProfile');
export const searchUsersByName = whenLoaded('searchUsersByName');
export const seedProjects = whenLoaded('seedProjects');
export const seedWritings = whenLoaded('seedWritings');
export const selectCoursePaperWinner = whenLoaded('selectCoursePaperWinner');
export const setCampaignStatus = whenLoaded('setCampaignStatus');
export const submitCampaignDesign = whenLoaded('submitCampaignDesign');
export const submitExamPaper = whenLoaded('submitExamPaper');
export const suspendProject = whenLoaded('suspendProject');
export const suspendWriting = whenLoaded('suspendWriting');
export const syncAndSaveProjectGitHub = whenLoaded('syncAndSaveProjectGitHub');
export const toggleCampaignSubmissionVote = whenLoaded('toggleCampaignSubmissionVote');
export const toggleFavorite = whenLoaded('toggleFavorite');
export const toggleVote = whenLoaded('toggleVote');
export const toggleWritingVote = whenLoaded('toggleWritingVote');
export const updateBankDetails = whenLoaded('updateBankDetails');
export const updateBoardNotice = whenLoaded('updateBoardNotice');
export const updateCampaignConfig = whenLoaded('updateCampaignConfig');
export const updateDiscordProfile = whenLoaded('updateDiscordProfile');
export const updateDisplayName = whenLoaded('updateDisplayName');
export const updateProjectCollaborationSettings = whenLoaded('updateProjectCollaborationSettings');
export const updateProjectDescription = whenLoaded('updateProjectDescription');
export const updateProjectDetails = whenLoaded('updateProjectDetails');
export const updateProjectField = whenLoaded('updateProjectField');
export const updateProjectStatus = whenLoaded('updateProjectStatus');
export const updateStudentVerification = whenLoaded('updateStudentVerification');
export const uploadProjectImage = whenLoaded('uploadProjectImage');
export const uploadStudentIdCard = whenLoaded('uploadStudentIdCard');
export const uploadUserAvatar = whenLoaded('uploadUserAvatar');
export const uploadUserBanner = whenLoaded('uploadUserBanner');
