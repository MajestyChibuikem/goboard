import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The campaign window's tabs and its data hook are replaced with stand-ins, so this
// checks only how CampaignHubModal puts them together.
const TABS = { QuestsTab: 'quests', TrackerTab: 'tracker', UploadTab: 'upload', SubmissionsTab: 'submissions' } as const;
for (const [name, tab] of Object.entries(TABS)) {
  vi.doMock(`../../components/campaignHub/${name}`, () => ({
    [name]: () => React.createElement('div', null, `TAB:${tab}`),
  }));
}

vi.doMock('../../components/campaignHub/useCampaignHub', () => ({
  useCampaignHub: ({ initialTab }: { initialTab: string }) => ({
    activeTab: initialTab,
    setActiveTab: () => {},
    isCampaignUnlocked: true,
    minXp: 100,
    userXp: 150,
    seasonLabel: 'Season 1',
    reduceMotion: true,
    submissions: [],
  }),
}));

const campaign = {
  id: 'c1',
  title: 'Test campaign',
  season: 1,
  minXp: 100,
  linkLabel: 'Figma link',
};

async function shownTabs(initialTab: string, withCampaign = true) {
  const { CampaignHubModal } = await import('../../components/CampaignHubModal');
  const html = renderToStaticMarkup(
    React.createElement(CampaignHubModal, {
      initialTab: initialTab as any,
      campaign: withCampaign ? (campaign as any) : null,
      campaignConfig: {} as any,
      onClose: () => {},
      onOpenPaydaySetup: () => {},
      onRequireAuth: () => {},
    })
  );
  return Object.values(TABS).filter((tab) => html.includes(`TAB:${tab}<`));
}

describe('CampaignHubModal', () => {
  it.each(Object.values(TABS))('shows only the %s tab when it is selected', async (tab) => {
    expect(await shownTabs(tab)).toEqual([tab]);
  });

  it('shows no campaign tab when there is no campaign', async () => {
    expect(await shownTabs('upload', false)).toEqual([]);
  });
});
