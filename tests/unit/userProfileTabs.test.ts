import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

// The profile page's parts and data hooks are replaced with stand-ins, so this checks
// only how UserProfile puts them together.
const PARTS = ['ProfileHeader', 'OverviewTab', 'WalletTab', 'CustomizeProfileModal', 'EditNameModal'];
for (const name of PARTS) {
  vi.doMock(`../../components/profile/${name}`, () => ({
    [name]: () => React.createElement('div', null, `PART:${name}`),
  }));
}

const hook = (value: Record<string, unknown>) => () => value;
vi.doMock('../../components/profile/useMyProjects', () => ({ useMyProjects: hook({ setContributedProjects: () => {} }) }));
vi.doMock('../../components/profile/useGitHubConnection', () => ({ useGitHubConnection: hook({}) }));
vi.doMock('../../components/profile/useProfileUploads', () => ({ useProfileUploads: hook({}) }));
vi.doMock('../../components/profile/useDisplayNameEdit', () => ({ useDisplayNameEdit: hook({ showEditName: false }) }));
vi.doMock('../../components/profile/useProfileStyle', () => ({ useProfileStyle: hook({ showCustomizeModal: false }) }));
vi.doMock('../../components/profile/usePayoutDetails', () => ({ usePayoutDetails: hook({}) }));
vi.doMock('../../components/profile/profileDisplay', () => ({ profileDisplay: () => ({}) }));
vi.doMock('../../services/firestoreService', () => ({
  subscribeToCampaignConfig: () => () => {},
  DEFAULT_CAMPAIGN_CONFIG: {},
}));
vi.doMock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1' },
    profile: { uid: 'u1', xp: 0 },
    loading: false,
    refreshProfile: () => Promise.resolve(),
  }),
}));

async function render(url: string) {
  const { UserProfile } = await import('../../components/UserProfile');
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [url] },
      React.createElement(UserProfile, { onBack: () => {}, onProjectClick: () => {} })
    )
  );
  return PARTS.filter((name) => html.includes(`PART:${name}<`));
}

describe('UserProfile', () => {
  it('shows the header and the Overview tab by default', async () => {
    expect(await render('/profile')).toEqual(['ProfileHeader', 'OverviewTab']);
  });

  it('shows the Wallet tab instead with ?tab=wallet', async () => {
    expect(await render('/profile?tab=wallet')).toEqual(['ProfileHeader', 'WalletTab']);
  });
});
