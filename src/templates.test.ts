import path from 'node:path';
import { format, getFileInfo, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';

import {
  placeholderNames,
  placeholders,
  render,
  type Values,
} from './placeholders.ts';
import {
  isSeeded,
  isTemplatePath,
  readTemplate,
  templatePaths,
} from './templates.ts';

/**
The repository's root, where Prettier finds this repository's config.
*/
const root = path.join(import.meta.dirname, '..');

/**
A value longer than any line a formatter wraps at.
*/
const longValue = 100;

/**
The longest owner and the longest repository name that GitHub allows.
*/
const longestOwner = 39;

const longestName = 100;

/**
The values at both ends of the lengths a repository can hold: a single
character, after the `@` of a code owner, before the domain of an address, on
each side of a repository's slash, and in its name, and longer than any line,
or as long as GitHub allows. The year always has four digits.
*/
const samples: readonly Values[] = [
  {
    codeowners: '@a',
    conduct: 'a@b.c',
    holder: 'A',
    name: 'b',
    repository: 'a/b',
    year: '2026',
  },
  {
    codeowners: `@${'a'.repeat(longValue)}`,
    conduct: `${'a'.repeat(longValue)}@b.c`,
    holder: 'A'.repeat(longValue),
    name: 'b'.repeat(longestName),
    repository: `${'a'.repeat(longestOwner)}/${'b'.repeat(longestName)}`,
    year: '2026',
  },
];

/**
The quotes that a repository's Prettier may keep: this repository's single
quotes, or Prettier's default double quotes. A template quotes nothing that
the setting would change, such as the labels of an issue form.
*/
const quoteStyles = [
  { quotes: 'single', singleQuote: true },
  { quotes: 'double', singleQuote: false },
] as const;

/**
The templates that Prettier formats: those it has a parser for, by the path
of the copy.
*/
const parsed = await Promise.all(
  templatePaths.map(async (templatePath) => {
    const { inferredParser } = await getFileInfo(path.join(root, templatePath));
    return inferredParser === null ? [] : [templatePath];
  }),
);
const formatted = parsed.flat();

describe('templates', () => {
  it.each(templatePaths)('%s uses only known placeholders', (templatePath) => {
    const unknown = placeholderNames(readTemplate(templatePath)).filter(
      (name) => placeholders[name] === undefined,
    );

    expect(unknown).toStrictEqual([]);
  });

  it('recognizes the path of each template, and no other', () => {
    expect(templatePaths.every((file) => isTemplatePath(file))).toBe(true);
    expect(isTemplatePath('CHANGELOG.md')).toBe(false);
  });

  it('seeds the starting points, and syncs the rest', () => {
    expect(templatePaths.filter((file) => isSeeded(file))).toStrictEqual([
      '.github/PULL_REQUEST_TEMPLATE.md',
      'CONTRIBUTING.md',
      'README.md',
      'SECURITY.md',
    ]);
    expect(isSeeded('CHANGELOG.md')).toBe(false);
  });

  it('formats at least one template with Prettier', () => {
    expect(formatted).toContain('CODE_OF_CONDUCT.md');
  });

  // A copy that the repository's formatter rewrites would read as edited, so
  // every value sits where its length cannot change the layout.
  describe.each(formatted)('%s, rendered', (templatePath) => {
    describe.each(quoteStyles)('with $quotes quotes', ({ singleQuote }) => {
      it.each(samples)('is left as it is by Prettier', async (values) => {
        const file = path.join(root, templatePath);
        const text = render(readTemplate(templatePath), values);
        const options = await resolveConfig(file);

        expect(
          await format(text, { ...options, filepath: file, singleQuote }),
        ).toBe(text);
      });
    });
  });
});
