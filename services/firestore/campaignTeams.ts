import { onSnapshot, query, where, type Query } from 'firebase/firestore';
import { playerFromData, teamFromData, type CampaignPlayer, type CampaignTeam } from '../../shared/campaignTeams';
import { campaignPlayersCol, campaignTeamsCol } from './shared';

// Teams for team campaigns. Browsers only read these; changes go through the server
// (campaignTeamAction in services/xpClient.ts).

export interface MyCampaignTeam {
  /** Null until the student signs up. */
  player: CampaignPlayer | null;
  team: CampaignTeam | null;
  /** Teams that invited this student and are waiting for an answer. */
  invitations: CampaignTeam[];
}

/** Joins several listeners into one value, sent once every one of them has answered. */
function combine<T extends Record<string, unknown>>(
  queries: { [K in keyof T]: { q: Query; read: (docs: Array<{ id: string; data: () => any }>) => T[K] } },
  callback: (value: T) => void,
  onError?: (err: unknown) => void
) {
  const value: Partial<T> = {};
  const keys = Object.keys(queries) as Array<keyof T>;
  const stops = keys.map((key) =>
    onSnapshot(
      queries[key].q,
      (snap) => {
        value[key] = queries[key].read(snap.docs);
        if (keys.every((k) => k in value)) callback({ ...value } as T);
      },
      (err) => {
        console.warn('campaign teams listener failed:', err);
        onError?.(err);
      }
    )
  );
  return () => stops.forEach((stop) => stop());
}

export function subscribeToMyCampaignTeam(
  campaignId: string,
  uid: string,
  callback: (value: MyCampaignTeam) => void,
  onError?: (err: unknown) => void
) {
  const inCampaign = (docs: Array<{ id: string; data: () => any }>) =>
    docs.map((d) => teamFromData(d.id, d.data())).filter((t) => t.campaignId === campaignId);
  return combine<{ player: CampaignPlayer | null; team: CampaignTeam | null; invitations: CampaignTeam[] }>(
    {
      player: {
        q: query(campaignPlayersCol, where('uid', '==', uid)),
        read: (docs) => docs.map((d) => playerFromData(d.data())).find((p) => p.campaignId === campaignId) ?? null,
      },
      team: { q: query(campaignTeamsCol, where('memberUids', 'array-contains', uid)), read: (docs) => inCampaign(docs)[0] ?? null },
      invitations: { q: query(campaignTeamsCol, where('invitedUids', 'array-contains', uid)), read: inCampaign },
    },
    callback,
    onError
  );
}

/** Everyone who signed up and every team, for the admin's pairing board. */
export function subscribeToCampaignTeamBoard(
  campaignId: string,
  callback: (value: { players: CampaignPlayer[]; teams: CampaignTeam[] }) => void,
  onError?: (err: unknown) => void
) {
  return combine<{ players: CampaignPlayer[]; teams: CampaignTeam[] }>(
    {
      players: { q: query(campaignPlayersCol, where('campaignId', '==', campaignId)), read: (docs) => docs.map((d) => playerFromData(d.data())) },
      teams: { q: query(campaignTeamsCol, where('campaignId', '==', campaignId)), read: (docs) => docs.map((d) => teamFromData(d.id, d.data())) },
    },
    callback,
    onError
  );
}
