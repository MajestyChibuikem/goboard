import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The admin page's tabs and data hooks are replaced with stand-ins, so this checks
// only how AdminQueue puts them together: exactly one tab is shown at a time.
const TABS = {
  AnalyticsTab: 'analytics',
  XpHistoryTab: 'xp-history',
  DesignCampaignTab: 'design-campaign',
  ExamPapersTab: 'exam-papers',
  IdVerificationTab: 'id-verification',
  PaydayTab: 'payday',
  ProjectsTab: 'projects',
  LiteratureTab: 'literature',
} as const;

for (const [name, tab] of Object.entries(TABS)) {
  vi.doMock(`../../components/admin/${name}`, () => ({
    [name]: () => React.createElement('div', null, `TAB:${tab}`),
  }));
}

const hook = (value: Record<string, unknown>) => () => value;
vi.doMock('../../components/admin/useAnalytics', () => ({ useAnalytics: hook({}) }));
vi.doMock('../../components/admin/useCampaignSettings', () => ({
  useCampaignSettings: hook({
    campaignConfig: { nairaPer500Coins: 500, paydayDate: '2026-12-31T00:00:00.000Z' },
  }),
}));
vi.doMock('../../components/admin/useCampaignEntries', () => ({ useCampaignEntries: hook({ pendingCampaignCount: 0 }) }));
vi.doMock('../../components/admin/useExamPapers', () => ({ useExamPapers: hook({ pendingPaperCount: 0 }) }));
vi.doMock('../../components/admin/useIdVerification', () => ({ useIdVerification: hook({ pendingVerifications: [] }) }));
vi.doMock('../../components/admin/usePayday', () => ({ usePayday: hook({ qualifiedPaydayUsers: [] }) }));
vi.doMock('../../components/admin/useProjectQueue', () => ({
  useProjectQueue: hook({ pendingProjects: [], showResetConfirm: false, processing: null }),
}));
vi.doMock('../../components/admin/useWritingQueue', () => ({ useWritingQueue: hook({ pendingWritings: [] }) }));
vi.doMock('../../components/admin/useLightbox', () => ({
  useLightbox: hook({ lightboxImages: [], lightboxIndex: 0, lightboxCaption: '' }),
}));
vi.doMock('../../components/admin/useXpAudit', () => ({
  useXpAudit: hook({ xpAuditUsers: [], xpHistoryEvents: [], xpAuditLoaded: false }),
}));
vi.doMock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { uid: 'admin', isAdmin: true }, loading: false }),
}));

describe('AdminQueue', () => {
  it('shows only the selected tab (Analytics first)', async () => {
    const { AdminQueue } = await import('../../components/AdminQueue');
    const html = renderToStaticMarkup(
      React.createElement(AdminQueue, { onBack: () => {}, onProjectClick: () => {} })
    );
    const shown = Object.values(TABS).filter((tab) => html.includes(`TAB:${tab}<`));
    expect(shown).toEqual(['analytics']);
  });
});
