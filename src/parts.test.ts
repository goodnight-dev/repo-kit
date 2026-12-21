import { describe, expect, it } from 'vitest';

import { hasParts, selectParts } from './parts.ts';

/**
 * A template with a base and two parts, laid out as Dependabot's settings are:
 * a blank line before each entry but the first, and the npm entry for three
 * stacks.
 */
const template = `updates:
  - package-ecosystem: github-actions

  # repo-kit stacks: node, typescript, react
  - package-ecosystem: npm
  # repo-kit end

  # repo-kit stacks: go
  - package-ecosystem: gomod
  # repo-kit end
`;

describe('hasParts', () => {
  it('finds a template with parts', () => {
    expect(hasParts(template)).toBe(true);
  });

  it('finds none in a template without them', () => {
    expect(hasParts('root = true\n# repo-kit end\n')).toBe(false);
  });
});

describe('selectParts', () => {
  it('returns a template without parts as it is', () => {
    const text = 'root = true\n\n[*]\nindent_style = space\n';

    expect(selectParts(text, ['node'])).toBe(text);
  });

  it('keeps the parts for the stacks given, without their markers', () => {
    expect(selectParts(template, ['go', 'node'])).toBe(`updates:
  - package-ecosystem: github-actions

  - package-ecosystem: npm

  - package-ecosystem: gomod
`);
  });

  it.each(['node', 'typescript', 'react'] as const)(
    'keeps a part for %s, one of the stacks it names',
    (stack) => {
      expect(selectParts(template, [stack])).toBe(`updates:
  - package-ecosystem: github-actions

  - package-ecosystem: npm
`);
    },
  );

  it('leaves out a part for other stacks, with the blank line before it', () => {
    expect(selectParts(template, ['go'])).toBe(`updates:
  - package-ecosystem: github-actions

  - package-ecosystem: gomod
`);
  });

  it('leaves out every part for a repository without stacks', () => {
    expect(selectParts(template, [])).toBe(
      'updates:\n  - package-ecosystem: github-actions\n',
    );
  });

  it('takes only a blank line that sits right before a part it leaves out', () => {
    const adjacent =
      'a\n# repo-kit stacks: go\nb\n# repo-kit end\n# repo-kit stacks: perl\nc\n# repo-kit end\n';

    expect(selectParts(adjacent, ['perl'])).toBe('a\nc\n');
  });

  it.each([
    [
      'a part for a name that is no stack',
      '# repo-kit stacks: rust\na\n# repo-kit end\n',
      'A part of the template names "rust", no stack.',
    ],
    [
      'a part inside another part',
      '# repo-kit stacks: go\n# repo-kit stacks: node\na\n# repo-kit end\n# repo-kit end\n',
      'A part of the template opens inside another part.',
    ],
    [
      'an end that closes no part',
      'a\n# repo-kit end\n',
      'A "# repo-kit end" in the template closes no part.',
    ],
    [
      'a part without an end',
      '# repo-kit stacks: go\na\n',
      'A part of the template has no "# repo-kit end".',
    ],
  ])('throws on %s', (_name, text, message) => {
    expect(() => selectParts(text, [])).toThrow(message);
  });
});
