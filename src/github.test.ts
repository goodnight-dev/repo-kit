import { describe, expect, it } from 'vitest';

import { isRepository, nameOf, repositoryOf } from './github.ts';

describe('nameOf', () => {
  it.each([
    ['a/b', 'b'],
    ['octo-org/octo-repo', 'octo-repo'],
    ['octocat/octocat.github.io', 'octocat.github.io'],
  ])('reads the name of %s as %s', (repository, name) => {
    expect(nameOf(repository)).toBe(name);
  });
});

describe('repositoryOf', () => {
  it.each([
    'git@github.com:octo-org/octo-repo.git',
    'git@github.com:octo-org/octo-repo',
    'github.com:octo-org/octo-repo.git',
    'https://github.com/octo-org/octo-repo.git',
    'https://github.com/octo-org/octo-repo',
    'https://github.com/octo-org/octo-repo/',
    'https://octocat@github.com/octo-org/octo-repo.git',
    'ssh://git@github.com/octo-org/octo-repo.git',
    'ssh://git@github.com:22/octo-org/octo-repo',
    'HTTPS://GitHub.com/octo-org/octo-repo.git',
  ])('reads %s as octo-org/octo-repo', (url) => {
    expect(repositoryOf(url)).toBe('octo-org/octo-repo');
  });

  it('keeps the dots in a name and drops only the final .git', () => {
    expect(repositoryOf('git@github.com:octocat/octocat.github.io.git')).toBe(
      'octocat/octocat.github.io',
    );
  });

  it.each([
    'https://gitlab.com/octo-org/octo-repo.git',
    'git@gitlab.com:octo-org/octo-repo.git',
    'git@github-work:octo-org/octo-repo.git',
    'https://github.com.example/octo-org/octo-repo.git',
    'https://notgithub.com/octo-org/octo-repo.git',
    'https://github.com/octo-org',
    'https://github.com/octo-org/octo-repo/tree/main',
    '/srv/git/octo-repo.git',
    '../octo-repo',
  ])('reads no repository on GitHub in %s', (url) => {
    expect(repositoryOf(url)).toBeUndefined();
  });
});

describe('isRepository', () => {
  it.each(['a/b', 'octo-org/octo-repo', 'Octo-Org/octo_repo.js'])(
    'accepts %s',
    (text) => {
      expect(isRepository(text)).toBe(true);
    },
  );

  it.each(['octo-repo', '-octo/repo', 'octo-/repo', 'octo/', 'a/b/c', 'a b/c'])(
    'refuses %s',
    (text) => {
      expect(isRepository(text)).toBe(false);
    },
  );
});
