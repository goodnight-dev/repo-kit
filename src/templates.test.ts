import path from 'node:path';
import { format, getFileInfo, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';

import { selectParts } from './parts.ts';
import type { Values } from './placeholders.ts';
import { placeholderNames, placeholders, render } from './placeholders.ts';
import type { Stack } from './stacks.ts';
import { stackNames } from './stacks.ts';
import {
  isSeeded,
  isTemplatePath,
  readTemplate,
  templatePaths,
} from './templates.ts';

/**
 * A text that a template's parts select, and the stacks that select it, in
 * words.
 */
interface Selection {
  readonly stacks: string;
  readonly text: string;
}

const dependabotFile = '.github/dependabot.yml';

/** The repository's root, where Prettier finds this repository's config. */
const root = path.join(import.meta.dirname, '..');

/** A value longer than any line a formatter wraps at. */
const longValue = 100;

/** The longest owner and the longest repository name that GitHub allows. */
const longestOwner = 39;

const longestName = 100;

/**
 * The values at both ends of the lengths a repository can hold: a single
 * character, after the `@` of a code owner, before the domain of an address, on
 * each side of a repository's slash, and in its name, and longer than any line,
 * or as long as GitHub allows. The year always has four digits.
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
 * The quotes that a repository's Prettier may keep: this repository's single
 * quotes, or Prettier's default double quotes. A template quotes nothing that
 * the setting would change, such as the labels of an issue form.
 */
const quoteStyles = [
  { quotes: 'single', singleQuote: true },
  { quotes: 'double', singleQuote: false },
] as const;

/**
 * Every set of stacks a repository can record, from none to all seven: each set
 * of the stacks before one, without it and with it, for each stack in turn. The
 * smaller sets come first, so a text is named by the fewest stacks that select
 * it.
 */
function allStackSets(): readonly (readonly Stack[])[] {
  let sets: readonly (readonly Stack[])[] = [[]];
  for (const stack of stackNames) {
    sets = sets.flatMap((set) => [set, [...set, stack]]);
  }
  return sets.toSorted((left, right) =>
    left.length === right.length
      ? left.join(', ').localeCompare(right.join(', '), 'en')
      : left.length - right.length,
  );
}

const stackSets = allStackSets();

/** The ecosystems that a copy of Dependabot's settings updates, in order. */
function ecosystems(text: string): readonly string[] {
  const found: string[] = [];
  for (const { groups } of text.matchAll(
    /^ {2}- package-ecosystem: (?<ecosystem>\S+)$/gmv,
  )) {
    const ecosystem = groups?.['ecosystem'];
    if (ecosystem !== undefined) {
      found.push(ecosystem);
    }
  }
  return found;
}

/**
 * Each text that a template's parts select from every set of stacks, with the
 * first set that selects it. A template without parts selects one text, for any
 * stacks.
 */
function selections(templatePath: string): readonly Selection[] {
  const template = readTemplate(templatePath);
  const texts = new Map<string, readonly Stack[]>();
  for (const stacks of stackSets) {
    const text = selectParts(template, stacks);
    if (!texts.has(text)) {
      texts.set(text, stacks);
    }
  }
  if (texts.size === 1) {
    return [{ stacks: 'any stacks', text: template }];
  }
  return [...texts].map(([text, stacks]) => ({
    stacks: stacks.length === 0 ? 'no stack' : stacks.join(', '),
    text,
  }));
}

/**
 * The templates that Prettier formats: those it has a parser for, by the path
 * of the copy.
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

  it.each(templatePaths)(
    '%s closes each part it opens, and names only known stacks',
    (templatePath) => {
      expect(() =>
        selectParts(readTemplate(templatePath), stackNames),
      ).not.toThrow();
    },
  );

  it.each([
    [[], ['github-actions']],
    [['node'], ['github-actions', 'npm']],
    [['typescript'], ['github-actions', 'npm']],
    [['react'], ['github-actions', 'npm']],
    [['python'], ['github-actions', 'uv']],
    [['perl'], ['github-actions']],
    [['go'], ['github-actions', 'gomod']],
    [['docker'], ['github-actions', 'docker']],
    [
      ['go', 'node'],
      ['github-actions', 'npm', 'gomod'],
    ],
    [stackNames, ['github-actions', 'npm', 'uv', 'gomod', 'docker']],
  ] as const)(
    'has Dependabot update GitHub Actions and, for the stacks %j, %j',
    (stacks, expected) => {
      const text = selectParts(readTemplate(dependabotFile), stacks);

      expect(ecosystems(text)).toStrictEqual(expected);
    },
  );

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
  // every value sits where its length cannot change the layout, and every set
  // of stacks selects parts that leave it as Prettier prints it.
  describe.each(formatted)('%s, rendered', (templatePath) => {
    const cases = selections(templatePath).flatMap((selection) =>
      quoteStyles.map((style) => ({ ...selection, ...style })),
    );

    describe.each(cases)(
      'for $stacks, with $quotes quotes',
      ({ singleQuote, text: selected }) => {
        it.each(samples)('is left as it is by Prettier', async (values) => {
          const file = path.join(root, templatePath);
          const text = render(selected, values);
          const options = await resolveConfig(file);

          await expect(
            format(text, { ...options, filepath: file, singleQuote }),
          ).resolves.toBe(text);
        });
      },
    );
  });
});
