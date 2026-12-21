import { spawnSync } from 'node:child_process';

/**
 * The URL of the `origin` remote of the repository that holds a directory, as
 * git fetches from it, after any `insteadOf` rewrite, if it has one.
 */
export function originUrl(directory: string): string | undefined {
  return git(directory, ['remote', 'get-url', 'origin']);
}

/** The top of the git work tree that holds a directory, if one does. */
export function topLevel(directory: string): string | undefined {
  return git(directory, ['rev-parse', '--show-toplevel']);
}

/**
 * The name git gives as the author of a commit made in a directory: its
 * `user.name`, if one is set.
 */
export function username(directory: string): string | undefined {
  const name = git(directory, ['config', 'user.name']);
  return name === '' ? undefined : name;
}

/**
 * What git prints for a command run in a directory, without the final newline,
 * or nothing when the command fails or git is not installed.
 */
function git(
  directory: string,
  gitArguments: readonly string[],
): string | undefined {
  const result = spawnSync('git', gitArguments, {
    cwd: directory,
    encoding: 'utf8',
  });
  return result.status === 0 ? result.stdout.trimEnd() : undefined;
}
