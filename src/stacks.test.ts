import { describe, expect, it } from 'vitest';

import type { Stack } from './stacks.ts';
import {
  detectStacks,
  foundAtRoot,
  isStack,
  resolveStacks,
  sortedStacks,
  stackNames,
} from './stacks.ts';
import { temporaryRepository, writeText } from './testing.ts';

/** A repository with a package.json at its root, and nothing else. */
function nodeRepository(): string {
  return repositoryWith([['package.json', '{}\n']]);
}

/**
 * A repository that holds the files given, each by its path from the root, with
 * the text given.
 */
function repositoryWith(files: readonly (readonly [string, string])[]): string {
  const root = temporaryRepository();
  for (const [file, text] of files) {
    writeText(root, file, text);
  }
  return root;
}

describe('stacks', () => {
  it('names the seven stacks, sorted by name', () => {
    expect(stackNames).toStrictEqual([
      'docker',
      'go',
      'node',
      'perl',
      'python',
      'react',
      'typescript',
    ]);
  });

  it.each<string>(stackNames)('knows %s as a stack', (name) => {
    expect(isStack(name)).toBe(true);
  });

  it.each(['', 'Node', 'javascript', 'rust'])(
    'knows no stack named %j',
    (name) => {
      expect(isStack(name)).toBe(false);
    },
  );

  it('sorts stacks by name, and lists each once', () => {
    expect(
      sortedStacks(['typescript', 'node', 'typescript', 'docker']),
    ).toStrictEqual(['docker', 'node', 'typescript']);
  });
});

describe('detectStacks', () => {
  it('finds no stacks at a root without their files', () => {
    expect(
      detectStacks(repositoryWith([['README.md', '# Engine\n']])),
    ).toStrictEqual([]);
  });

  it.each([
    ['Dockerfile', 'docker'],
    ['go.mod', 'go'],
    ['package.json', 'node'],
    ['cpanfile', 'perl'],
    ['pyproject.toml', 'python'],
    ['tsconfig.json', 'typescript'],
  ] as const)('finds a %s at the root as %s', (file, stack) => {
    expect(detectStacks(repositoryWith([[file, '{}\n']]))).toStrictEqual([
      stack,
    ]);
  });

  it.each(['dependencies', 'devDependencies', 'peerDependencies'])(
    'finds React among the %s of a package.json',
    (field) => {
      const packageJson = JSON.stringify({ [field]: { react: '^19.0.0' } });

      expect(
        detectStacks(repositoryWith([['package.json', packageJson]])),
      ).toStrictEqual(['node', 'react']);
    },
  );

  it.each([
    '{"dependencies": {"preact": "^10.0.0"}}',
    '{"dependencies": ["react"]}',
    '["react"]',
    'null',
    '{',
  ])('finds no React in a package.json that reads %s', (packageJson) => {
    expect(
      detectStacks(repositoryWith([['package.json', packageJson]])),
    ).toStrictEqual(['node']);
  });

  it('finds every stack at once, sorted by name', () => {
    const root = repositoryWith([
      ['Dockerfile', 'FROM node:24\n'],
      ['cpanfile', "requires 'Moo';\n"],
      ['go.mod', 'module example.com/engine\n'],
      ['package.json', '{"dependencies": {"react": "^19.0.0"}}\n'],
      ['pyproject.toml', '[project]\nname = "engine"\n'],
      ['tsconfig.json', '{}\n'],
    ]);

    expect(detectStacks(root)).toStrictEqual(stackNames);
  });

  it('looks only at the root', () => {
    expect(
      detectStacks(repositoryWith([['packages/app/package.json', '{}\n']])),
    ).toStrictEqual([]);
  });
});

describe('resolveStacks', () => {
  it('takes the stacks given first', () => {
    expect(
      resolveStacks(
        { given: ['go'], hasParts: true, recorded: ['perl'] },
        nodeRepository(),
      ),
    ).toStrictEqual({ isFound: false, stacks: ['go'] });
  });

  it('takes the recorded stacks over what it finds', () => {
    expect(
      resolveStacks(
        { given: undefined, hasParts: true, recorded: ['perl'] },
        nodeRepository(),
      ),
    ).toStrictEqual({ isFound: false, stacks: ['perl'] });
  });

  it('finds the stacks at the root when a template has parts and none are recorded', () => {
    expect(
      resolveStacks(
        { given: undefined, hasParts: true, recorded: [] },
        nodeRepository(),
      ),
    ).toStrictEqual({ isFound: true, stacks: ['node'] });
  });

  it('looks for no stacks when no template has parts', () => {
    expect(
      resolveStacks(
        { given: undefined, hasParts: false, recorded: [] },
        nodeRepository(),
      ),
    ).toStrictEqual({ isFound: false, stacks: [] });
  });
});

describe('foundAtRoot', () => {
  it.each([
    [[], "no stacks at the repository's root"],
    [['node'], "the stack node at the repository's root"],
    [
      ['node', 'typescript'],
      "the stacks node and typescript at the repository's root",
    ],
    [
      ['docker', 'go', 'node'],
      "the stacks docker, go, and node at the repository's root",
    ],
  ] as const satisfies readonly (readonly [readonly Stack[], string])[])(
    'says %j were found as %j',
    (stacks, words) => {
      expect(foundAtRoot(stacks)).toBe(words);
    },
  );
});
