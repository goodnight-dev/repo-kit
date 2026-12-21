import { originUrl } from './git.ts';

/**
 * A repository on GitHub, as `owner/name`: an owner of letters, digits, and
 * hyphens between them, and a name of letters, digits, `.`, `_`, and `-`.
 */
const repositoryPattern = /^[\da-z](?:[\d\-a-z]*[\da-z])?\/[\w\-.]+$/iv;

/**
 * A remote URL on GitHub, in each form git takes: HTTPS, `ssh://`, and the
 * scp-like `git@github.com:owner/name`, each with or without `.git`.
 */
const remotePattern =
  /^(?:https:\/\/(?:[^\/@]+@)?github\.com\/|ssh:\/\/(?:[^\/@]+@)?github\.com(?::\d+)?\/|(?:[^\/:@]+@)?github\.com:)(?<path>.+?)(?:\.git)?\/?$/iv;

/**
 * The repository on GitHub that the `origin` remote of a directory's repository
 * names, as `owner/name`, if it names one.
 */
export function gitHubRepository(directory: string): string | undefined {
  const url = originUrl(directory);
  return url === undefined ? undefined : repositoryOf(url);
}

/** Whether a text names a repository on GitHub, as `owner/name`. */
export function isRepository(text: string): boolean {
  return repositoryPattern.test(text);
}

/**
 * The name of a repository on GitHub without its owner: the part of
 * `owner/name` after the slash.
 */
export function nameOf(repository: string): string {
  return repository.slice(repository.indexOf('/') + 1);
}

/**
 * The repository that a remote URL names on GitHub, as `owner/name`, or nothing
 * for a URL on another host, such as an SSH host alias.
 */
export function repositoryOf(url: string): string | undefined {
  const repository = remotePattern.exec(url)?.groups?.['path'];
  return repository !== undefined && isRepository(repository)
    ? repository
    : undefined;
}
