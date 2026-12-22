import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Options } from 'prettier';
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
  markdownInPlaceOf,
  readTemplate,
  templatePaths,
} from './templates.ts';
import { temporaryRepository, writeText } from './testing.ts';

/**
 * A template that Prettier formats, with the layout that this repository's
 * Prettier config gives its copy, and the one that the EditorConfig template
 * gives it alone.
 */
interface Formatted {
  readonly editorConfig: Layout;
  readonly own: Layout;
  readonly templatePath: string;
}

/**
 * Prettier's options that lay out Markdown and YAML, which a repository may
 * set: the width, how prose wraps, the indentation, and the line endings.
 */
type Layout = Readonly<
  Pick<
    Options,
    'endOfLine' | 'printWidth' | 'proseWrap' | 'tabWidth' | 'useTabs'
  >
>;

/**
 * A text that a template's parts select, and the stacks that select it, in
 * words.
 */
interface Selection {
  readonly stacks: string;
  readonly text: string;
}

/**
 * A layout that a repository's Prettier may give a copy, and the words that
 * name it.
 */
interface Setting {
  readonly options: Layout;
  readonly setting: string;
}

const dependabotFile = '.github/dependabot.yml';

const bugReportForm = '.github/ISSUE_TEMPLATE/bug_report.yml';

/** A Markdown issue template that a repository may keep in place of a form. */
const markdownBugReport = '.github/ISSUE_TEMPLATE/bug_report.md';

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
 * Prettier's defaults with prose wrapped, as a repository may format YAML: a
 * value that does not fit on its key's line moves to a line of its own.
 */
const wrappedProse: Setting = {
  options: { proseWrap: 'always' },
  setting: "Prettier's defaults with prose wrapped",
};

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
 * The template at the path, with Prettier's options for its copy, if Prettier
 * has a parser for the copy's path, or else nothing. The options of the
 * EditorConfig template come from the folder, which holds that template.
 */
async function formattedTemplate(
  templatePath: string,
  directory: string,
): Promise<readonly Formatted[]> {
  const file = path.join(root, templatePath);
  const { inferredParser } = await getFileInfo(file);
  if (inferredParser === null) {
    return [];
  }
  const editorConfig = await resolveConfig(path.join(directory, templatePath), {
    editorconfig: true,
  });
  const own = await resolveConfig(file);
  return [{ editorConfig: editorConfig ?? {}, own: own ?? {}, templatePath }];
}

/**
 * The templates that Prettier formats, with Prettier's options for each copy:
 * this repository's, and those that the EditorConfig template gives a
 * repository with no Prettier config. Prettier reads those in a temporary
 * folder that holds the EditorConfig template and an empty Prettier config,
 * which stops the search for one in the folders above.
 */
async function formattedTemplates(): Promise<readonly Formatted[]> {
  const directory = mkdtempSync(path.join(tmpdir(), 'repo-kit-'));
  try {
    writeFileSync(
      path.join(directory, '.editorconfig'),
      readTemplate('.editorconfig'),
    );
    writeFileSync(path.join(directory, '.prettierrc.json'), '{}\n');
    const found = await Promise.all(
      templatePaths.map(
        async (templatePath) =>
          await formattedTemplate(templatePath, directory),
      ),
    );
    return found.flat();
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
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
 * The settings that a repository's Prettier may format the template's copy
 * with: this repository's, Prettier's defaults, and the widths that the
 * EditorConfig template sets, with prose as it is written; and, for YAML,
 * Prettier's defaults with prose wrapped.
 */
function settingsFor({
  editorConfig,
  own,
  templatePath,
}: Formatted): readonly Setting[] {
  const settings: readonly Setting[] = [
    { options: own, setting: "this repository's settings" },
    { options: {}, setting: "Prettier's defaults" },
    { options: editorConfig, setting: "the EditorConfig template's widths" },
  ];
  return templatePath.endsWith('.yml') ? [...settings, wrappedProse] : settings;
}

const formatted = await formattedTemplates();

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

  it('names a Markdown template of the same name in place of a missing form', () => {
    const repository = temporaryRepository();
    writeText(repository, markdownBugReport, 'What happened?\n');

    expect(markdownInPlaceOf(bugReportForm, repository)).toBe(
      markdownBugReport,
    );
    expect(
      markdownInPlaceOf('.github/ISSUE_TEMPLATE/task.yml', repository),
    ).toBeUndefined();
  });

  it('names no Markdown template in place of a form that is there', () => {
    const repository = temporaryRepository();
    writeText(repository, markdownBugReport, 'What happened?\n');
    writeText(repository, bugReportForm, readTemplate(bugReportForm));

    expect(markdownInPlaceOf(bugReportForm, repository)).toBeUndefined();
  });

  it('names no Markdown template in place of a file that is no form', () => {
    const repository = temporaryRepository();
    writeText(repository, '.github/ISSUE_TEMPLATE/config.md', 'A template.\n');
    writeText(repository, '.github/dependabot.md', 'Notes.\n');

    expect(
      markdownInPlaceOf('.github/ISSUE_TEMPLATE/config.yml', repository),
    ).toBeUndefined();
    expect(markdownInPlaceOf(dependabotFile, repository)).toBeUndefined();
  });

  it('formats at least one template with Prettier', () => {
    expect(formatted.map(({ templatePath }) => templatePath)).toContain(
      'CODE_OF_CONDUCT.md',
    );
  });

  // A copy that the repository's formatter rewrites would read as edited, so
  // every value sits where its length cannot change the layout, and every set
  // of stacks selects parts that leave it as Prettier prints it. That holds at
  // each setting a repository may format it with: this repository's, Prettier's
  // defaults, and the widths that the EditorConfig template sets, with prose as
  // it is written; and, for YAML, at Prettier's defaults with prose wrapped,
  // where only a value that fits on its key's line within 80 columns stays.
  describe.each(formatted)('$templatePath, rendered', (template) => {
    const styles = settingsFor(template).flatMap((setting) =>
      quoteStyles.map((style) => ({ ...setting, ...style })),
    );
    const cases = selections(template.templatePath).flatMap((selection) =>
      styles.map((style) => ({ ...selection, ...style })),
    );

    it('takes a width from the EditorConfig template', () => {
      expect(template.editorConfig).toHaveProperty('printWidth');
    });

    describe.each(cases)(
      'for $stacks, with $quotes quotes, at $setting',
      ({ options, singleQuote, text: selected }) => {
        it.each(samples)('is left as it is by Prettier', async (values) => {
          const file = path.join(root, template.templatePath);
          const text = render(selected, values);

          await expect(
            format(text, { ...options, filepath: file, singleQuote }),
          ).resolves.toBe(text);
        });
      },
    );
  });
});
