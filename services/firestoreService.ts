// Firestore reads and writes, one file per area in services/firestore/.
// This file re-exports what was public here before the split, so imports elsewhere stay the same.

export { getUserPrivateDetails, projectFromData, sanitizeFirestoreData, subscribeToUserPrivateDetails, userPrivateDetailsRef } from './firestore/shared';
export { checkProjectAvailability, createProject, getProjectById, getProjectBySlugOrId, isProjectTitleTaken, subscribeToProjects, updateProjectField } from './firestore/projects';
export { canPostUpdate, claimHandle, deleteProject, getUserApprovedProjects, getUserProfile, getUserProjects, isHandleAvailable, resetDatabase, resolveProfileUid, updateDisplayName, uploadStudentIdCard, uploadUserAvatar, uploadUserBanner } from './firestore/profiles';
export { getProjectVoters, getUserVotes, subscribeToUserVotes, toggleVote } from './firestore/votes';
export type { ProjectVoterInfo } from './firestore/votes';
export { addComment, awardCommentXP } from './firestore/comments';
export { addProjectUpdate, updateProjectStatus } from './firestore/projectUpdates';
export { approveProject, rejectProject, restoreProject, resubmitProject, subscribeToPendingProjects, suspendProject, updateProjectDescription, updateProjectDetails } from './firestore/admin';
export { uploadProjectImage } from './firestore/uploads';
export { createNotification, deleteExpiredNotifications, findUserByDisplayName, getBoardNotice, markNotificationAsViewed, parseMentions, requestCollaboration, searchUsersByName, subscribeToUserNotifications, updateBoardNotice } from './firestore/notifications';
export { fetchLeaderboardPage, getLeaderboardRank, getPioneers, getTopUsersByXP } from './firestore/leaderboards';
export type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope } from './firestore/leaderboards';
export { getUserFavorites, seedProjects, subscribeToUserFavorites, toggleFavorite } from './firestore/favorites';
export { addWritingComment, approveWriting, createWriting, deleteWriting, getUserApprovedWritings, getWritingById, rejectWriting, restoreWriting, seedWritings, subscribeToPendingWritings, subscribeToUserLitVotes, subscribeToWritings, suspendWriting, toggleWritingVote } from './firestore/literature';
export { DEFAULT_CAMPAIGN_CONFIG, getCampaignConfig, markStudentAsPaid, normalizeCampaignConfig, normalizeCourseCode, rejectCoursePaper, saveOnboardingDraftFields, selectCoursePaperWinner, submitExamPaper, subscribeToCampaignConfig, subscribeToCourseBounties, subscribeToExamPapers, subscribeToPayoutHistory, subscribeToPendingVerifications, subscribeToUserExamPapers, subscribeToUsersWithGoCoins, updateBankDetails, updateCampaignConfig, updateDiscordProfile, updateStudentVerification } from './firestore/economy';
export { disconnectUserGitHubProfile, getUserContributedProjects, matchGitHubContributorsToUsers, notifyAuthorOfPullRequest, saveUserGitHubProfile, subscribeToTopGitHubBuilders, syncAndSaveProjectGitHub, updateProjectCollaborationSettings } from './firestore/github';
export { approveCampaignSubmission, countCampaignEntries, deleteCampaign, markCampaignSubmissionWinner, rejectCampaignSubmission, saveCampaign, setCampaignStatus, submitCampaignDesign, subscribeToCampaignSubmissions, subscribeToCampaigns, toggleCampaignSubmissionVote } from './firestore/campaigns';
