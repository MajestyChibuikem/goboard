// The released version of GoBoard. release-please updates the line below when it
// opens a release PR, so don't edit it by hand (see RELEASING.md).
export const APP_VERSION = '0.0.0'; // x-release-please-version

const REPO = 'https://github.com/MajestyChibuikem/goboard';

/** Link to this version's release notes (or the releases list before the first release). */
export function releaseNotesUrl(version = APP_VERSION): string {
  return version === '0.0.0' ? `${REPO}/releases` : `${REPO}/releases/tag/v${version}`;
}

/** "v1.2.0", or "dev" for builds made before the first release. */
export const versionLabel = (version = APP_VERSION) => (version === '0.0.0' ? 'dev' : `v${version}`);
