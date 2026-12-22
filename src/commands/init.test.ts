import { rmSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { blobId } from '../blob.ts';
import { exitCode } from '../context.ts';
import {
  emptyManifest,
  manifestPath,
  readManifest,
  writeManifest,
} from '../manifest.ts';
import { selectParts } from '../parts.ts';
import type { Values } from '../placeholders.ts';
import { render } from '../placeholders.ts';
import { readTemplate, templatePaths } from '../templates.ts';
import {
  capture,
  git,
  readText,
  temporaryRepository,
  testYear,
  writeText,
} from '../testing.ts';

const codeowners = '@lovelace';

const conduct = 'conduct@example.com';

const holder = 'Ada Lovelace';

const repositoryName = 'lovelace/engine';

const codeOfConductFile = 'CODE_OF_CONDUCT.md';

const licenseFile = 'LICENSE';

const ownLicense = 'A license of the repository’s own.\n';

const ownPullRequestTemplate = 'A template of the repository’s own.\n';

const pullRequestTemplate = '.github/PULL_REQUEST_TEMPLATE.md';

const dependabotFile = '.github/dependabot.yml';

const bugReportFile = '.github/ISSUE_TEMPLATE/bug_report.yml';

/** A Markdown issue template that a repository may keep in place of a form. */
const markdownBugReportFile = '.github/ISSUE_TEMPLATE/bug_report.md';

const markdownBugReport =
  '---\nname: Bug report\nabout: Report a bug.\n---\n\nWhat happened?\n';

/** How init names the Markdown template in place of the bug report form. */
const inPlace = 'with bug_report.md, a Markdown template, in its place';

const question = 'Go ahead? [y/N] ';

/**
 * What init says before it asks about the stacks it found, in the tests'
 * repositories, which have no file at their root that shows a stack.
 */
const noStacksListed =
  "init found no stacks at the repository's root. Pass --stacks to name them instead.\n";

/**
 * What init says as it goes about the stacks it found, in the same
 * repositories.
 */
const noStacksFound = "Found no stacks at the repository's root.\n";

/**
 * init's command line with the code owners and the address for conduct reports,
 * which nothing in a repository gives, and the repository, which the tests'
 * repositories have no origin remote to give.
 */
const initArguments: readonly string[] = [
  'init',
  '--codeowners',
  codeowners,
  '--conduct',
  conduct,
  '--repository',
  repositoryName,
];

/**
 * The values the tests' repositories give: the code owners, the address for
 * conduct reports, and the repository on init's command line, the name that the
 * repository gives, git's user.name, and the year.
 */
const testValues: Values = {
  codeowners,
  conduct,
  holder,
  name: 'engine',
  repository: repositoryName,
  year: testYear,
};

/**
 * What init prints before it asks about the files it records, in a repository
 * without stacks where every file is missing but the ones named, which it says
 * what it does with, and the ones left out, which it does not record.
 */
function listing(
  intents: Readonly<Record<string, string>> = {},
  leftOut: readonly string[] = [],
): string {
  const lines = templatePaths
    .filter((file) => !leftOut.includes(file))
    .map(
      (file) =>
        `  ${file}: ${intents[file] ?? 'missing, so init writes it from its template'}\n`,
    );
  return `${noStacksListed}init will record these files in ${manifestPath}:\n${lines.join('')}`;
}

/**
 * What init prints as it goes about the files it records, in a repository
 * without stacks where every file is missing but the ones named, which it says
 * what it did with, and the ones left out, which it does not record.
 */
function outcomes(
  lines: Readonly<Record<string, string>> = {},
  leftOut: readonly string[] = [],
): string {
  const files = templatePaths
    .filter((file) => !leftOut.includes(file))
    .map((file) => `${lines[file] ?? `Wrote ${file}.`}\n`);
  return `${noStacksFound}${files.join('')}`;
}

/**
 * Each template, as it renders with the values given, for a repository that
 * records no stacks, as the tests' repositories record none.
 */
function rendered(values: Values = testValues): Record<string, string> {
  return Object.fromEntries(
    templatePaths.map((file) => [
      file,
      render(selectParts(readTemplate(file), []), values),
    ]),
  );
}

/** A repository whose git configuration names the tests' holder. */
function repository(): string {
  const root = temporaryRepository();
  git(root, 'config', 'user.name', holder);
  return root;
}

/** The text of each template's file in a repository. */
function textsOf(root: string): Record<string, string> {
  return Object.fromEntries(
    templatePaths.map((file) => [file, readText(root, file)]),
  );
}

describe('repo-kit init', () => {
  it('writes every template in a new repository, and records them', async () => {
    const root = repository();
    const texts = rendered();

    await expect(
      capture([...initArguments, '--yes'], root),
    ).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: outcomes(),
    });
    expect(textsOf(root)).toStrictEqual(texts);
    expect(readManifest(root)).toStrictEqual({
      kind: 'read',
      manifest: {
        files: Object.fromEntries(
          templatePaths.map((file) => [
            file,
            { blob: blobId(texts[file] ?? ''), template: file },
          ]),
        ),
        stacks: [],
        values: testValues,
      },
    });
    await expect(capture(['check'], root)).resolves.toHaveProperty(
      'code',
      exitCode.success,
    );
  });

  it('keeps the files a repository has, and check reports each difference', async () => {
    const root = repository();
    const texts = rendered();
    writeText(root, 'LICENSE', ownLicense);
    writeText(root, 'CODE_OF_CONDUCT.md', texts['CODE_OF_CONDUCT.md'] ?? '');

    await expect(
      capture([...initArguments, '--yes'], root),
    ).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${outcomes({
        [codeOfConductFile]:
          'Recorded CODE_OF_CONDUCT.md, which already matches its template.',
        [licenseFile]: 'Kept LICENSE, which differs from its template.',
      })}repo-kit check reports each kept file as different from its template.\n`,
    });
    expect(readText(root, 'LICENSE')).toBe(ownLicense);
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'files', 'LICENSE'],
      {
        blob: blobId(texts['LICENSE'] ?? ''),
        template: 'LICENSE',
      },
    );

    const { code, stdout } = await capture(['check'], root);

    expect(code).toBe(exitCode.failure);
    expect(stdout).toContain(
      'LICENSE: different from its template, with no reason recorded\n',
    );
    expect(stdout).toContain('CODE_OF_CONDUCT.md: current\n');
  });

  it('lists what it will do and asks first', async () => {
    const root = repository();
    writeText(root, 'LICENSE', ownLicense);
    const kept = {
      [licenseFile]: 'Kept LICENSE, which differs from its template.',
    };

    await expect(capture(initArguments, root, 'y')).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${listing({
        [licenseFile]: 'differs from its template, so init keeps it as it is',
      })}${question}${outcomes(kept)}repo-kit check reports each kept file as different from its template.\n`,
    });
    expect(readManifest(root)).toHaveProperty('kind', 'read');
  });

  it('records a seeded file the repository has as its own', async () => {
    const root = repository();
    const texts = rendered();
    writeText(root, pullRequestTemplate, ownPullRequestTemplate);

    await expect(capture(initArguments, root, 'y')).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${listing({
        [pullRequestTemplate]:
          "seeded, so init records it as the repository's own",
      })}${question}${outcomes({
        [pullRequestTemplate]: `Recorded ${pullRequestTemplate} as the repository's own, since it is seeded.`,
      })}`,
    });
    expect(readText(root, pullRequestTemplate)).toBe(ownPullRequestTemplate);
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'files', pullRequestTemplate],
      {
        blob: blobId(texts[pullRequestTemplate] ?? ''),
        template: pullRequestTemplate,
      },
    );
    await expect(capture(['check'], root)).resolves.toHaveProperty(
      'code',
      exitCode.success,
    );
  });

  it('leaves out a form that a Markdown template of the same name is in place of', async () => {
    const root = repository();
    writeText(root, markdownBugReportFile, markdownBugReport);

    await expect(capture(initArguments, root, 'y')).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${listing({}, [bugReportFile])}init will leave out these forms:\n  ${bugReportFile}: missing, ${inPlace}\n${question}${outcomes({}, [bugReportFile])}Left out ${bugReportFile}, ${inPlace}.\n`,
    });
    expect(() => readText(root, bugReportFile)).toThrow('ENOENT');
    expect(readText(root, markdownBugReportFile)).toBe(markdownBugReport);
    expect(readManifest(root)).not.toHaveProperty([
      'manifest',
      'files',
      bugReportFile,
    ]);
    await expect(capture(['check'], root)).resolves.toHaveProperty(
      'code',
      exitCode.success,
    );
  });

  it('says so and asks nothing when it lacks only forms it leaves out', async () => {
    const root = repository();
    writeText(root, markdownBugReportFile, markdownBugReport);
    await capture([...initArguments, '--yes'], root);
    const manifest = readManifest(root);

    await expect(capture(['init'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${manifestPath} already records every template but the forms that init leaves out:\n  ${bugReportFile}: missing, ${inPlace}\n`,
    });
    expect(readManifest(root)).toStrictEqual(manifest);
    expect(() => readText(root, bugReportFile)).toThrow('ENOENT');
  });

  it.each(['yes', ' Y '])('goes ahead on the answer %j', async (answer) => {
    const root = repository();

    await expect(capture(initArguments, root, answer)).resolves.toHaveProperty(
      'stdout',
      `${listing()}${question}${outcomes()}`,
    );
    expect(textsOf(root)).toStrictEqual(rendered());
  });

  it.each(['n', '', 'yes please'])(
    'writes nothing on the answer %j',
    async (answer) => {
      const root = repository();

      await expect(capture(initArguments, root, answer)).resolves.toStrictEqual(
        {
          code: exitCode.success,
          stderr: '',
          stdout: `${listing()}${question}Wrote nothing.\n`,
        },
      );
      expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
      expect(() => readText(root, 'LICENSE')).toThrow('ENOENT');
    },
  );

  it('writes nothing without a terminal and without --yes, and names the flag', async () => {
    const root = repository();

    await expect(capture(initArguments, root)).resolves.toStrictEqual({
      code: exitCode.usage,
      stderr:
        'repo-kit: init asks before it writes, and standard input is not a terminal. Pass --yes to go ahead without asking.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
    expect(() => readText(root, 'LICENSE')).toThrow('ENOENT');
  });

  it('changes nothing the first run recorded when run again', async () => {
    const root = repository();
    writeText(root, 'LICENSE', ownLicense);
    await capture([...initArguments, '--yes'], root);
    const manifest = readManifest(root);
    writeText(root, '.editorconfig', 'root = true\n');
    rmSync(path.join(root, 'CODE_OF_CONDUCT.md'));

    await expect(capture(['init'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${manifestPath} already records every template.\n`,
    });
    expect(readManifest(root)).toStrictEqual(manifest);
    expect(readText(root, '.editorconfig')).toBe('root = true\n');
    expect(readText(root, 'LICENSE')).toBe(ownLicense);
    expect(() => readText(root, 'CODE_OF_CONDUCT.md')).toThrow('ENOENT');
  });

  it('brings in only the templates the manifest lacks', async () => {
    const root = temporaryRepository();
    const values = {
      codeowners: '@hopper',
      conduct: 'conduct@example.org',
      holder: 'Grace Hopper',
      name: 'Compiler',
      repository: 'hopper/compiler',
      year: '1952',
    };
    const license = render(readTemplate('LICENSE'), values);
    writeText(root, 'LICENSE', ownLicense);
    writeManifest(root, {
      ...emptyManifest,
      files: {
        [licenseFile]: { blob: blobId(license), template: licenseFile },
      },
      values,
    });
    const recorded = readManifest(root);

    await expect(capture(['init', '--yes'], root)).resolves.toHaveProperty(
      'stdout',
      `${noStacksFound}${templatePaths
        .filter((file) => file !== 'LICENSE')
        .map((file) => `Wrote ${file}.\n`)
        .join('')}`,
    );
    expect(readText(root, 'LICENSE')).toBe(ownLicense);
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'files', 'LICENSE'],
      { blob: blobId(license), template: 'LICENSE' },
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values'],
      recorded.kind === 'read' ? recorded.manifest.values : undefined,
    );
  });

  it('finds the stacks at the root, records them, and writes their parts', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');
    writeText(root, 'go.mod', 'module example.com/engine\n');

    await expect(
      capture([...initArguments, '--yes'], root),
    ).resolves.toHaveProperty(
      'stdout',
      outcomes().replace(
        noStacksFound,
        "Found the stacks go and node at the repository's root.\n",
      ),
    );
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['go', 'node']),
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['go', 'node'],
    );
    await expect(capture(['check'], root)).resolves.toHaveProperty(
      'code',
      exitCode.success,
    );
  });

  it('names the stacks it found before it asks', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');
    writeText(root, 'tsconfig.json', '{}\n');

    await expect(capture(initArguments, root, 'n')).resolves.toHaveProperty(
      'stdout',
      `${listing().replace(
        noStacksListed,
        "init found the stacks node and typescript at the repository's root. Pass --stacks to name them instead.\n",
      )}${question}Wrote nothing.\n`,
    );
  });

  it('takes --stacks over what it finds, and records them', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');

    await expect(
      capture([...initArguments, '--stacks', 'python,go', '--yes'], root),
    ).resolves.toHaveProperty('stdout', outcomes().replace(noStacksFound, ''));
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['go', 'python']),
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['go', 'python'],
    );
  });

  it('lists no stacks before it asks when --stacks names them', async () => {
    const root = repository();

    await expect(
      capture([...initArguments, '--stacks', 'node'], root, 'n'),
    ).resolves.toHaveProperty(
      'stdout',
      `${listing().replace(noStacksListed, '')}${question}Wrote nothing.\n`,
    );
  });

  it('takes the recorded stacks over what it finds', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');
    writeManifest(root, { ...emptyManifest, stacks: ['python'] });

    await expect(
      capture([...initArguments, '--yes'], root),
    ).resolves.toHaveProperty('stdout', outcomes().replace(noStacksFound, ''));
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['python']),
    );
  });

  it('refuses without the values it cannot detect, names each flag, and writes nothing', async () => {
    const root = repository();

    await expect(capture(['init', '--yes'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the code owners, the address for conduct reports, or the repository on GitHub. Pass --codeowners <owners>, --conduct <email>, and --repository <owner/name>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
  });

  it('names every missing value in one run, in a repository without a user.name', async () => {
    const root = temporaryRepository();

    await expect(capture(['init', '--yes'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the code owners, the address for conduct reports, the copyright holder, or the repository on GitHub. Pass --codeowners <owners>, --conduct <email>, --holder <name>, and --repository <owner/name>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
  });

  it('refuses without the address for conduct reports, names the flag, and writes nothing', async () => {
    const root = repository();

    await expect(
      capture(
        [
          'init',
          '--codeowners',
          codeowners,
          '--repository',
          repositoryName,
          '--yes',
        ],
        root,
      ),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the address for conduct reports. Pass --conduct <email>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
  });

  it('refuses without a copyright holder, names the flag, and writes nothing', async () => {
    const root = temporaryRepository();

    await expect(
      capture([...initArguments, '--yes'], root),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the copyright holder. Pass --holder <name>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
  });

  it('takes values from flags first, and records them', async () => {
    const root = repository();
    const values = {
      codeowners: '@hopper grace@example.com',
      conduct: 'grace@example.com',
      holder: 'Grace Hopper',
      name: 'A-0 System',
      repository: 'hopper/compiler',
      year: '1952',
    };

    await expect(
      capture(
        [
          'init',
          '--yes',
          '--codeowners',
          values.codeowners,
          '--conduct',
          values.conduct,
          '--holder',
          values.holder,
          '--name',
          values.name,
          '--repository',
          values.repository,
          '--year',
          values.year,
        ],
        root,
      ),
    ).resolves.toHaveProperty('code', exitCode.success);
    expect(textsOf(root)).toStrictEqual(rendered(values));
    expect(readManifest(root)).toHaveProperty(['manifest', 'values'], values);
  });

  it('takes the repository from an origin remote on GitHub', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'git@github.com:hopper/compiler.git');

    await expect(
      capture(
        ['init', '--yes', '--codeowners', codeowners, '--conduct', conduct],
        root,
      ),
    ).resolves.toHaveProperty('code', exitCode.success);
    expect(readText(root, 'SECURITY.md')).toContain(
      '\n\n[Report a vulnerability](https://github.com/hopper/compiler/security/advisories/new)\n\n',
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values', 'repository'],
      'hopper/compiler',
    );
  });

  it('refuses to work with a manifest it cannot read', async () => {
    const root = repository();
    writeManifest(root, emptyManifest);
    writeText(root, manifestPath, '{}\n');

    await expect(capture(['init', '--yes'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: `repo-kit: ${manifestPath} needs "version": 1.\n`,
      stdout: '',
    });
  });

  it.each([
    [['LICENSE'], 'init takes no files'],
    [['--force'], '--force applies only to add'],
    [['--year', '26'], '--year needs four digits, not "26"'],
    [['--holder', ' '], '--holder needs a name'],
    [['--codeowners', ' '], '--codeowners needs an owner'],
    [
      ['--codeowners', 'lovelace'],
      '--codeowners needs each owner as @user, @org/team, or an email address, not "lovelace"',
    ],
    [
      ['--conduct', 'conduct'],
      '--conduct needs an email address, not "conduct"',
    ],
    [
      ['--repository', 'engine'],
      '--repository needs the repository as owner/name, not "engine"',
    ],
    [['--stacks', ' '], '--stacks needs a stack'],
    [
      ['--stacks', 'Node'],
      '--stacks needs each stack as docker, go, node, perl, python, react, or typescript, not "Node"',
    ],
  ])('rejects init %j as a usage error', async (argv, message) => {
    const { code, stderr } = await capture(['init', ...argv], repository());

    expect(code).toBe(exitCode.usage);
    expect(stderr.startsWith(`repo-kit: ${message}\n`)).toBe(true);
  });
});
