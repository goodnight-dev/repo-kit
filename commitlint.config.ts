import type { UserConfig } from '@commitlint/types';
import { RuleConfigSeverity } from '@commitlint/types';

/** The longest header, the length that git and GitHub show on one line. */
const headerMaxLength = 72;

/**
 * Dependabot writes its own commit messages: a header that can run past
 * 72 characters, release notes in the body, and no issue reference. Each one
 * ends with Dependabot's sign-off.
 */
const dependabotSignOff = 'Signed-off-by: dependabot[bot] <support@github.com>';

function isDependabotCommit(message: string): boolean {
  return (
    /^chore\(deps(?:-dev)?\): /v.test(message) &&
    message.trimEnd().endsWith(dependabotSignOff)
  );
}

/**
 * The release workflow writes the commit of the version pull request, which
 * releases the changes of several issues and so names none. Only this exact
 * message is exempt: `commit-message` in .github/workflows/release.yml.
 */
const releaseCommitMessage = `chore(release): version the package

Gathered by the release workflow from the pending changesets.`;

function isReleaseCommit(message: string): boolean {
  return message.trim() === releaseCommitMessage;
}

const config: UserConfig = {
  extends: ['@commitlint/config-conventional'],
  ignores: [isDependabotCommit, isReleaseCommit],
  rules: {
    // config-conventional only warns about these, and a warning still lets the
    // commit through.
    'body-leading-blank': [RuleConfigSeverity.Error, 'always'],
    'footer-leading-blank': [RuleConfigSeverity.Error, 'always'],
    'header-max-length': [RuleConfigSeverity.Error, 'always', headerMaxLength],
    // Every commit references its issue. Merges, reverts, and fixups are
    // exempt through commitlint's default ignores.
    'references-empty': [RuleConfigSeverity.Error, 'never'],
    // A scope names one part of the repository.
    'scope-enum': [
      RuleConfigSeverity.Error,
      'always',
      ['adr', 'cli', 'deps', 'deps-dev', 'manifest', 'release', 'templates'],
    ],
    // The reference is a trailer, spelled `refs: #<issue>` in lowercase.
    'trailer-exists': [RuleConfigSeverity.Error, 'always', 'refs: #'],
  },
};

export default config;
