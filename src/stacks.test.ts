import { describe, expect, it } from 'vitest';

import { isStack, sortedStacks, stackNames } from './stacks.ts';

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

  it.each(stackNames)('knows %s as a stack', (name) => {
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
