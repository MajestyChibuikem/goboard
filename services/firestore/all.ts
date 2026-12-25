// Everything in services/firestore/, loaded together in the background by
// dataLoader.ts. Import the functions from services/firestoreService.ts.

export { getUserPrivateDetails, projectFromData, sanitizeFirestoreData, subscribeToUserPrivateDetails, userPrivateDetailsRef } from './shared';
export { checkProjectAvailability, createProject, getProjectById, getProjectBySlugOrId, isProjectTitleTaken, subscribeToProjects, updateProjectField } from './projects';
export { canPostUpdate, claimHandle, deleteProject, getUserApprovedProjects, getUserProfile, getUserProjects, isHandleAvailable, resetDatabase, resolveProfileUid, updateDisplayName, uploadStudentIdCard, uploadUserAvatar, uploadUserBanner } from './profiles';
export { getProjectVoters, getUserVotes, subscribeToUserVotes, toggleVote } from './votes';
export type { ProjectVoterInfo } from './votes';
export { addComment, awardCommentXP } from './comments';
export { addProjectUpdate, updateProjectStatus } from './projectUpdates';
export { approveProject, rejectProject, restoreProject, resubmitProject, subscribeToPendingProjects, suspendProject, updateProjectDescription, updateProjectDetails } from './admin';
export { uploadProjectImage } from './uploads';
export { createNotification, deleteExpiredNotifications, findUserByDisplayName, getBoardNotice, markNotificationAsViewed, parseMentions, requestCollaboration, searchUsersByName, subscribeToUserNotifications, updateBoardNotice } from './notifications';
export { fetchLeaderboardPage, getLeaderboardRank, getPioneers, getTopUsersByXP } from './leaderboards';
export type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope } from './leaderboards';
export { getUserFavorites, seedProjects, subscribeToUserFavorites, toggleFavorite } from './favorites';
export { addWritingComment, approveWriting, createWriting, deleteWriting, getUserApprovedWritings, getWritingById, rejectWriting, restoreWriting, seedWritings, subscribeToPendingWritings, subscribeToUserLitVotes, subscribeToWritings, suspendWriting, toggleWritingVote } from './literature';
export { DEFAULT_CAMPAIGN_CONFIG, getCampaignConfig, markStudentAsPaid, normalizeCampaignConfig, normalizeCourseCode, rejectCoursePaper, saveOnboardingDraftFields, selectCoursePaperWinner, submitExamPaper, subscribeToCampaignConfig, subscribeToCourseBounties, subscribeToExamPapers, subscribeToPayoutHistory, subscribeToPendingVerifications, subscribeToUserExamPapers, subscribeToUsersWithGoCoins, updateBankDetails, updateCampaignConfig, updateDiscordProfile, updateStudentVerification } from './economy';
export { disconnectUserGitHubProfile, getUserContributedProjects, matchGitHubContributorsToUsers, notifyAuthorOfPullRequest, saveUserGitHubProfile, subscribeToTopGitHubBuilders, syncAndSaveProjectGitHub, updateProjectCollaborationSettings } from './github';
export { approveCampaignSubmission, countCampaignEntries, deleteCampaign, markCampaignSubmissionWinner, rejectCampaignSubmission, saveCampaign, setCampaignStatus, submitCampaignDesign, subscribeToCampaignSubmissions, subscribeToCampaigns, toggleCampaignSubmissionVote } from './campaigns';
export { subscribeToCampaignScores } from './campaignScores';
export { subscribeToCampaignQualifiers, subscribeToCampaignTeamBoard, subscribeToMyCampaignTeam } from './campaignTeams';
