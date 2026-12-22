import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { exitCode } from '../context.ts';
import { manifestPath, readManifest, writeManifest } from '../manifest.ts';
import { selectParts } from '../parts.ts';
import type { Values } from '../placeholders.ts';
import { render } from '../placeholders.ts';
import type { Stack } from '../stacks.ts';
import { readTemplate } from '../templates.ts';
import {
  capture,
  git,
  temporaryRepository,
  testYear,
  writeText,
} from '../testing.ts';

const codeowners = '@lovelace';

const conduct = 'conduct@example.com';

const holder = 'Ada Lovelace';

const dependabotFile = '.github/dependabot.yml';

const bugReportFile = '.github/ISSUE_TEMPLATE/bug_report.yml';

/** A Markdown issue template that a repository may keep in place of a form. */
const markdownBugReportFile = '.github/ISSUE_TEMPLATE/bug_report.md';

/**
 * The flags that give the two values nothing in a repository gives: the code
 * owners and the address for conduct reports.
 */
const valueFlags: readonly string[] = [
  '--codeowners',
  codeowners,
  '--conduct',
  conduct,
];

/** What audit says about the stacks it found in a repository with none. */
const noStacksFound =
  "audit found no stacks at the repository's root. Pass --stacks to name them instead.\n";

/** The values the tests' repositories give, with the flags above. */
const testValues: Values = { codeowners, conduct, holder, year: testYear };

/** Every file of a repository outside `.git`, with its text, by path. */
function filesOf(root: string): Readonly<Record<string, string>> {
  const files = readdirSync(root, { encoding: 'utf8', recursive: true })
    .filter((file) => !file.startsWith(`.git${path.sep}`) && file !== '.git')
    .filter((file) => statSync(path.join(root, file)).isFile())
    .toSorted((left, right) => left.localeCompare(right, 'en'));
  return Object.fromEntries(
    files.map((file) => [file, readFileSync(path.join(root, file), 'utf8')]),
  );
}

/** A repository with every template written and recorded by `init`. */
async function initialized(): Promise<string> {
  const root = repository();
  await capture(
    ['init', '--yes', ...valueFlags, '--repository', 'lovelace/engine'],
    root,
  );
  return root;
}

/** The text a template renders to with the tests' values, for some stacks. */
function rendered(file: string, stacks: readonly Stack[] = []): string {
  return render(selectParts(readTemplate(file), stacks), testValues);
}

/** A repository whose git `user.name` gives the copyright holder. */
function repository(): string {
  const root = temporaryRepository();
  git(root, 'config', 'user.name', holder);
  return root;
}

describe('repo-kit audit', () => {
  it('reports each file without a manifest, and writes nothing', async () => {
    const root = repository();
    writeText(root, '.editorconfig', 'root = true\n');
    writeText(root, 'LICENSE', rendered('LICENSE'));
    writeText(root, 'README.md', '# An engine\n');
    const before = filesOf(root);

    await expect(
      capture(['audit', ...valueFlags], root),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 12 files fall short of the templates.\n',
      stdout: [
        noStacksFound,
        '.editorconfig: different from its template, with no reason recorded\n',
        '.gitattributes: missing\n',
        '.github/CODEOWNERS: missing\n',
        `${dependabotFile}: missing\n`,
        '.github/ISSUE_TEMPLATE/bug_report.yml: missing\n',
        '.github/ISSUE_TEMPLATE/config.yml: missing\n',
        '.github/ISSUE_TEMPLATE/feature_request.yml: missing\n',
        '.github/ISSUE_TEMPLATE/task.yml: missing\n',
        '.github/PULL_REQUEST_TEMPLATE.md: missing\n',
        'CODE_OF_CONDUCT.md: missing\n',
        'CONTRIBUTING.md: missing\n',
        'LICENSE: current\n',
        "README.md: seeded, so its text is the repository's own\n",
        'SECURITY.md: missing\n',
      ].join(''),
    });
    expect(filesOf(root)).toStrictEqual(before);
  });

  it('passes a repository whose files match every template', async () => {
    const root = await initialized();
    rmSync(path.join(root, manifestPath));
    const before = filesOf(root);
    const result = await capture(['audit', ...valueFlags], root);

    expect(result.code).toBe(exitCode.success);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain(`${noStacksFound}.editorconfig: current\n`);
    expect(result.stdout).toContain(`${dependabotFile}: current\n`);
    expect(result.stdout).toContain(
      "SECURITY.md: seeded, so its text is the repository's own\n",
    );
    expect(filesOf(root)).toStrictEqual(before);
  });

  it('gives each recorded copy the line that check gives it', async () => {
    const root = await initialized();
    writeText(root, 'LICENSE', 'A license of the repository’s own.\n');
    const checked = await capture(['check'], root);
    const audited = await capture(['audit'], root);

    expect(checked.code).toBe(exitCode.failure);
    expect(audited).toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 1 file falls short of the templates.\n',
      stdout: checked.stdout,
    });
  });

  it('compares each template the manifest lacks as init would record it', async () => {
    const root = repository();
    await capture(['add', 'LICENSE'], root);
    writeText(root, '.editorconfig', 'root = true\n');
    const result = await capture(['audit', ...valueFlags], root);

    expect(result.code).toBe(exitCode.failure);
    expect(result.stdout).toContain(
      '.editorconfig: different from its template, with no reason recorded\n',
    );
    expect(result.stdout).toContain('CONTRIBUTING.md: missing\n');
    expect(result.stdout).toContain('LICENSE: current\n');
  });

  it('names the flag for a value that nothing gives, and compares the rest', async () => {
    const root = repository();
    writeText(root, '.github/CODEOWNERS', `* ${codeowners}\n`);
    writeText(root, 'CODE_OF_CONDUCT.md', rendered('CODE_OF_CONDUCT.md'));
    writeText(root, 'LICENSE', rendered('LICENSE'));
    const result = await capture(['audit'], root);

    expect(result.code).toBe(exitCode.failure);
    expect(result.stdout).toContain(
      '.github/CODEOWNERS: not compared: nothing gives the code owners. Pass --codeowners <owners>.\n',
    );
    expect(result.stdout).toContain(
      'CODE_OF_CONDUCT.md: not compared: nothing gives the address for conduct reports. Pass --conduct <email>.\n',
    );
    expect(result.stdout).toContain('LICENSE: current\n');
  });

  it("names a Markdown template of the same name in a missing form's line", async () => {
    const root = repository();
    writeText(root, markdownBugReportFile, 'What happened?\n');
    const result = await capture(['audit', ...valueFlags], root);

    expect(result.code).toBe(exitCode.failure);
    expect(result.stderr).toBe(
      'repo-kit: 14 files fall short of the templates.\n',
    );
    expect(result.stdout).toContain(
      `${bugReportFile}: missing, with bug_report.md, a Markdown template, in its place\n.github/ISSUE_TEMPLATE/config.yml: missing\n`,
    );
  });

  it('compares with the parts for the stacks it finds at the root', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');
    writeText(root, dependabotFile, rendered(dependabotFile, ['node']));
    const { stdout } = await capture(['audit'], root);

    expect(stdout).toContain(
      "audit found the stack node at the repository's root. Pass --stacks to name them instead.\n",
    );
    expect(stdout).toContain(`${dependabotFile}: current\n`);
  });

  it('compares with the parts for the stacks a flag names', async () => {
    const root = repository();
    writeText(root, dependabotFile, rendered(dependabotFile, ['go']));
    const { stdout } = await capture(['audit', '--stacks', 'go'], root);

    expect(stdout).not.toContain('audit found');
    expect(stdout).toContain(`${dependabotFile}: current\n`);
  });

  it('fails on a manifest it cannot read', async () => {
    const root = repository();
    writeText(root, manifestPath, '{"version": 1, "files": {}}\n');

    await expect(capture(['audit'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: `repo-kit: ${manifestPath} needs "values", an object of strings.\n`,
      stdout: '',
    });
  });

  it('leaves an empty manifest as it is', async () => {
    const root = repository();
    writeManifest(root, { files: {}, stacks: [], values: {} });
    const before = filesOf(root);
    await capture(['audit'], root);

    expect(filesOf(root)).toStrictEqual(before);
    expect(readManifest(root).kind).toBe('read');
  });

  it.each([
    [['LICENSE'], 'audit takes no files'],
    [['--force'], '--force applies only to add'],
    [['--yes'], '--yes applies only to init'],
    [['--stacks', 'rust'], '--stacks needs each stack as'],
  ])('rejects audit %j as a usage error', async (argv, message) => {
    const result = await capture(['audit', ...argv], temporaryRepository());

    expect(result.code).toBe(exitCode.usage);
    expect(result.stderr.startsWith(`repo-kit: ${message}`)).toBe(true);
  });
});
