// Starting points for the campaign editor. A preset fills in the brief, the rubric and
// the entry rules; the admin then edits them. Text in {{double braces}} has to be
// replaced before the campaign can be published (see validateCampaign).

import { emptyQualifierTasks, type Campaign } from './campaigns.js';

export type CampaignPresetId = 'redesign' | 'design' | 'build';

export interface CampaignPreset {
  id: CampaignPresetId;
  name: string;
  /** Shown on the preset's card in the editor. */
  summary: string;
  fields: Pick<
    Campaign,
    | 'tagline' | 'briefMarkdown' | 'rubric' | 'minXp' | 'teamMode' | 'minTeamSize' | 'maxTeamSize'
    | 'linkLabel' | 'minReadmeWords' | 'needsAppUrl' | 'maxChanges' | 'allowForks'
    | 'hasQualifier' | 'qualifierTasks'
  >;
}

const lines = (...l: string[]) => l.join('\n');

export const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    id: 'redesign',
    name: 'Redesign an existing app',
    summary: 'Teams improve an app that already exists. Working web app, up to 8 changes judged.',
    fields: {
      tagline: 'Make {{app name}} better for the students who use it. Compete in a team.',
      briefMarkdown: lines(
        '## The app: {{app name}}',
        '',
        '{{What the app does, who uses it, and what is wrong with it today.}}',
        '',
        'You are improving the app that exists, not building a new one. Start from its code: {{link to the code}}',
        '',
        '## Your team',
        '',
        'Every team needs at least one designer and one front-end developer. Pass the qualifier on the **Your Team** tab first. Everyone who passes competes.',
        '',
        'Then invite teammates who have passed too, and they choose whether to accept. If you have no complete team when teams lock, we pair you up.',
        '',
        '## What counts as a change',
        '',
        'One change is **one user problem solved, in one pull request**. There is a limit on how many are judged, shown with the entry rules. If you make more, choose your best ones.',
        '',
        'Say in each pull request what the problem was and how you solved it, with before and after screenshots.',
        '',
        '## Off limits',
        '',
        '- Changing what the content says',
        '- Changing the backend or the data',
        '- Switching to a different framework',
        '',
        '## How to enter',
        '',
        '1. Fork the code and open your pull requests **in your own fork**.',
        '2. Put your app online so the judges can use it.',
        '3. Explain your approach in `README.md`.',
        '4. Enter with your fork, your working app, your Figma link and your pull requests.'
      ),
      rubric: [
        { label: 'Solves real user problems', points: 30 },
        { label: 'Design and accessibility', points: 25 },
        { label: 'Works well: code quality, speed and phones', points: 25 },
        { label: 'README and pull requests explain the changes', points: 10 },
        { label: 'Student votes', points: 10 },
      ],
      minXp: 100,
      teamMode: 'team',
      minTeamSize: 2,
      maxTeamSize: 3,
      linkLabel: 'Figma link',
      minReadmeWords: 80,
      needsAppUrl: true,
      maxChanges: 8,
      allowForks: true,
      hasQualifier: true,
      qualifierTasks: {
        everyone: lines(
          '**Accessibility review.** Use the app on your phone, then on a computer with only the keyboard. Find **3 problems** that make it hard for some students to use.',
          '',
          'For each one, say where it is, who it affects and how you would fix it, with a screenshot. Write it in a document anyone with the link can open.',
          '',
          'You pass with 3 real problems and a fix for each that would work.'
        ),
        designer: lines(
          '**One Figma screen.** Redesign one screen of the app at phone size. Fix at least one problem from your review.',
          '',
          'You pass if the text is easy to read, the buttons are easy to tap and the main action is clear. Set the file so anyone with the link can view it.'
        ),
        frontend: lines(
          '**One responsive page.** Build one page of the app and put it online. Any framework is fine, or none.',
          '',
          'You pass if it works from a small phone to a computer without scrolling sideways, and every link and button works with the keyboard.'
        ),
      },
    },
  },
  {
    id: 'design',
    name: 'Design only',
    summary: 'A Figma prototype, no code. Solo or duo.',
    fields: {
      tagline: 'Design {{what}} for GoUni students. Enter solo or as a duo.',
      briefMarkdown: lines(
        '## The challenge',
        '',
        '{{What to design, who it is for, and why it matters.}}',
        '',
        '## Required screens',
        '',
        '1. {{First screen}}',
        '2. {{Second screen}}',
        '3. {{Third screen}}',
        '',
        '## How to enter',
        '',
        'Make a clickable prototype and share a link anyone can open. Create a public GitHub repository and explain your design in `README.md`: who it is for, the problems you found, and why you made your choices.',
        '',
        'This is a design challenge. There is no bonus for code.'
      ),
      rubric: [
        { label: 'UX problem solving and navigation', points: 35 },
        { label: 'Visual craft, typography and accessibility', points: 25 },
        { label: 'Prototype and README clarity', points: 20 },
        { label: 'Student votes', points: 20 },
      ],
      minXp: 100,
      teamMode: 'solo_or_duo',
      minTeamSize: 2,
      maxTeamSize: 3,
      linkLabel: 'Figma or Google Drive link',
      minReadmeWords: 80,
      needsAppUrl: false,
      maxChanges: 0,
      allowForks: false,
      hasQualifier: false,
      qualifierTasks: emptyQualifierTasks(),
    },
  },
  {
    id: 'build',
    name: 'Build from scratch',
    summary: 'Teams design and build a new web app for a campus problem.',
    fields: {
      tagline: 'Build a web app that solves {{the problem}}. Compete in a team.',
      briefMarkdown: lines(
        '## The problem',
        '',
        '{{The campus problem to solve, and who has it.}}',
        '',
        '## What your app must do',
        '',
        '1. {{First feature}}',
        '2. {{Second feature}}',
        '3. {{Third feature}}',
        '',
        '## Your team',
        '',
        'Every team needs at least one designer and one front-end developer. Sign up on the **Your Team** tab and invite teammates, who choose whether to accept. If you have no complete team when teams lock, we pair you up.',
        '',
        '## How to enter',
        '',
        '1. Build your app in a new public GitHub repository, during the campaign.',
        '2. Put it online so the judges can use it.',
        '3. Explain in `README.md` what it does, how to run it, and who did what.',
        '4. Enter with your repository, your working app and your Figma link.'
      ),
      rubric: [
        { label: 'Solves the problem', points: 30 },
        { label: 'Works well: features, code quality and phones', points: 30 },
        { label: 'Design and accessibility', points: 20 },
        { label: 'README clarity', points: 10 },
        { label: 'Student votes', points: 10 },
      ],
      minXp: 100,
      teamMode: 'team',
      minTeamSize: 2,
      maxTeamSize: 4,
      linkLabel: 'Figma link',
      minReadmeWords: 80,
      needsAppUrl: true,
      maxChanges: 0,
      allowForks: false,
      hasQualifier: false,
      qualifierTasks: emptyQualifierTasks(),
    },
  },
];

/**
 * A campaign with a preset's brief, rubric and rules. Keeps what belongs to this
 * campaign: its title, slug, season, dates, rewards and status, and its tagline if the
 * admin wrote one.
 */
export function applyPreset(campaign: Campaign, id: CampaignPresetId): Campaign {
  const preset = CAMPAIGN_PRESETS.find((p) => p.id === id);
  if (!preset) return campaign;
  const tagline = campaign.tagline.trim();
  // One left by another preset isn't the admin's own.
  const ownTagline = tagline && !CAMPAIGN_PRESETS.some((p) => p.fields.tagline === tagline);
  return {
    ...campaign,
    ...preset.fields,
    tagline: ownTagline ? campaign.tagline : preset.fields.tagline,
    rubric: preset.fields.rubric.map((r) => ({ ...r })),
    qualifierTasks: { ...preset.fields.qualifierTasks },
  };
}
