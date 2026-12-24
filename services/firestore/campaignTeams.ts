import { onSnapshot, query, where, type Query } from 'firebase/firestore';
import { playerFromData, teamFromData, type CampaignPlayer, type CampaignTeam } from '../../shared/campaignTeams';
import { needsQualifier, type Campaign } from '../../shared/campaigns';
import { qualifierFromData, type CampaignQualifier } from '../../shared/campaignQualifiers';
import { campaignPlayersCol, campaignQualifiersCol, campaignTeamsCol } from './shared';

// Teams for team campaigns. Browsers only read these; changes go through the server
// (campaignTeamAction in services/xpClient.ts).

export interface MyCampaignTeam {
  /** Null until they send one, or when the campaign has no qualifier. */
  qualifier: CampaignQualifier | null;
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
  campaign: Pick<Campaign, 'id' | 'teamMode' | 'hasQualifier'>,
  uid: string,
  callback: (value: MyCampaignTeam) => void,
  onError?: (err: unknown) => void
) {
  const campaignId = campaign.id;
  const inCampaign = (docs: Array<{ id: string; data: () => any }>) =>
    docs.map((d) => teamFromData(d.id, d.data())).filter((t) => t.campaignId === campaignId);
  return combine<Omit<MyCampaignTeam, 'qualifier'> & { qualifier?: CampaignQualifier | null }>(
    {
      player: {
        q: query(campaignPlayersCol, where('uid', '==', uid)),
        read: (docs) => docs.map((d) => playerFromData(d.data())).find((p) => p.campaignId === campaignId) ?? null,
      },
      team: { q: query(campaignTeamsCol, where('memberUids', 'array-contains', uid)), read: (docs) => inCampaign(docs)[0] ?? null },
      invitations: { q: query(campaignTeamsCol, where('invitedUids', 'array-contains', uid)), read: inCampaign },
      ...(needsQualifier(campaign) && {
        qualifier: {
          q: query(campaignQualifiersCol, where('uid', '==', uid)),
          read: (docs: Array<{ id: string; data: () => any }>) =>
            docs.map((d) => qualifierFromData(d.data())).find((x) => x.campaignId === campaignId) ?? null,
        },
      }),
    },
    (value) => callback({ ...value, qualifier: value.qualifier ?? null }),
    onError
  );
}

/** Every qualifier students sent, for admins to review. */
export function subscribeToCampaignQualifiers(
  campaignId: string,
  callback: (value: CampaignQualifier[]) => void,
  onError?: (err: unknown) => void
) {
  return combine<{ list: CampaignQualifier[] }>(
    { list: { q: query(campaignQualifiersCol, where('campaignId', '==', campaignId)), read: (docs) => docs.map((d) => qualifierFromData(d.data())) } },
    ({ list }) => callback(list),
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
