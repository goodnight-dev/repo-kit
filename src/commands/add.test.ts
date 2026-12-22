import { mkdirSync, rmSync } from 'node:fs';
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
import { readTemplate } from '../templates.ts';
import {
  capture,
  git,
  readText,
  temporaryRepository,
  testYear,
  writeText,
} from '../testing.ts';

const codeOfConductFile = 'CODE_OF_CONDUCT.md';

const codeownersFile = '.github/CODEOWNERS';

const dependabotFile = '.github/dependabot.yml';

const holder = 'Ada Lovelace';

const licenseFile = 'LICENSE';

const readmeFile = 'README.md';

const securityFile = 'SECURITY.md';

/**
 * The link to private vulnerability reporting that the security policy writes
 * for ada/engine, the tests' repository on GitHub, in a paragraph of its own.
 */
const reportingLink =
  '\n\n[Report a vulnerability](https://github.com/ada/engine/security/advisories/new)\n\n';

/**
 * The title and the CI badge that the README writes for ada/engine, the tests'
 * repository on GitHub, each in a paragraph of its own.
 */
const readmeHead =
  '# engine\n\n[![CI](https://github.com/ada/engine/actions/workflows/ci.yml/badge.svg)](https://github.com/ada/engine/actions/workflows/ci.yml)\n\n';

/** The values the tests' repositories give: git's user.name, and the year. */
const testValues: Values = { holder, year: testYear };

/** The license, as the template renders it with a repository's values. */
function license(values: Values = testValues): string {
  return render(readTemplate(licenseFile), values);
}

/** A repository whose git configuration names the tests' holder. */
function repository(): string {
  const root = temporaryRepository();
  git(root, 'config', 'user.name', holder);
  return root;
}

describe('repo-kit add', () => {
  it('writes the license with the year and git user.name, and records it', async () => {
    const root = repository();

    await expect(capture(['add', 'LICENSE'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: 'Wrote LICENSE.\n',
    });
    expect(readText(root, 'LICENSE')).toContain(
      `Copyright (c) ${testYear} ${holder}\n`,
    );
    expect(readManifest(root)).toStrictEqual({
      kind: 'read',
      manifest: {
        files: {
          [licenseFile]: {
            blob: git(root, 'hash-object', licenseFile).trim(),
            template: licenseFile,
          },
        },
        stacks: [],
        values: { holder, year: testYear },
      },
    });
  });

  it('writes several templates at once, each once', async () => {
    const root = repository();
    const result = await capture(
      [
        'add',
        'LICENSE',
        '.editorconfig',
        'LICENSE',
        codeOfConductFile,
        '--conduct',
        'conduct@example.com',
      ],
      root,
    );

    expect(result.stdout).toBe(
      'Wrote LICENSE.\nWrote .editorconfig.\nWrote CODE_OF_CONDUCT.md.\n',
    );
    expect(readText(root, '.editorconfig')).toBe(readTemplate('.editorconfig'));
  });

  it('writes the parts of a template for the recorded stacks, and keeps the stacks', async () => {
    const root = repository();
    writeManifest(root, { ...emptyManifest, stacks: ['go', 'node'] });

    await expect(capture(['add', dependabotFile], root)).resolves.toStrictEqual(
      {
        code: exitCode.success,
        stderr: '',
        stdout: `Wrote ${dependabotFile}.\n`,
      },
    );
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['go', 'node']),
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['go', 'node'],
    );
  });

  it('finds the stacks at the root for a template with parts, and records them', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');
    writeText(root, 'go.mod', 'module example.com/engine\n');

    await expect(capture(['add', dependabotFile], root)).resolves.toStrictEqual(
      {
        code: exitCode.success,
        stderr: '',
        stdout: `Found the stacks go and node at the repository's root.\nWrote ${dependabotFile}.\n`,
      },
    );
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['go', 'node']),
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['go', 'node'],
    );
  });

  it('says so when it finds no stacks at the root', async () => {
    const root = repository();

    await expect(
      capture(['add', dependabotFile], root),
    ).resolves.toHaveProperty(
      'stdout',
      `Found no stacks at the repository's root.\nWrote ${dependabotFile}.\n`,
    );
    expect(readManifest(root)).toHaveProperty(['manifest', 'stacks'], []);
  });

  it('looks for no stacks for templates without parts', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');

    await expect(capture(['add', 'LICENSE'], root)).resolves.toHaveProperty(
      'stdout',
      'Wrote LICENSE.\n',
    );
    expect(readManifest(root)).toHaveProperty(['manifest', 'stacks'], []);
  });

  it('takes --stacks over what it finds, and records them', async () => {
    const root = repository();
    writeText(root, 'package.json', '{}\n');

    await expect(
      capture(['add', dependabotFile, '--stacks', 'docker'], root),
    ).resolves.toHaveProperty('stdout', `Wrote ${dependabotFile}.\n`);
    expect(readText(root, dependabotFile)).toBe(
      selectParts(readTemplate(dependabotFile), ['docker']),
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['docker'],
    );
  });

  it('records --stacks sorted by name and each once, with any template', async () => {
    const root = repository();
    await capture(
      ['add', 'LICENSE', '--stacks', 'typescript, node,node'],
      root,
    );

    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'stacks'],
      ['node', 'typescript'],
    );
  });

  it('records a file that already matches its template', async () => {
    const root = repository();
    writeText(root, 'LICENSE', license());

    await expect(capture(['add', 'LICENSE'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: 'Recorded LICENSE, which already matches its template.\n',
    });
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'files', 'LICENSE', 'blob'],
      blobId(license()),
    );
  });

  it('replaces an unedited copy of an earlier version of the template', async () => {
    const root = repository();
    const earlier = 'The license, as an earlier release wrote it.\n';
    writeText(root, 'LICENSE', earlier);
    writeManifest(root, {
      ...emptyManifest,
      files: {
        [licenseFile]: { blob: blobId(earlier), template: licenseFile },
      },
    });

    await expect(capture(['add', 'LICENSE'], root)).resolves.toHaveProperty(
      'stdout',
      'Replaced LICENSE, an unedited copy of an earlier version of its template.\n',
    );
    expect(readText(root, 'LICENSE')).toBe(license());
  });

  it.each([
    [
      'a file it did not write',
      emptyManifest,
      'already exists and differs from its template',
    ],
    [
      'an edited or kept copy',
      {
        ...emptyManifest,
        files: {
          [licenseFile]: { blob: blobId(license()), template: licenseFile },
        },
      },
      'differs from its template and from the text repo-kit recorded for it',
    ],
  ])(
    'refuses to replace %s, and writes nothing',
    async (_kind, recorded, state) => {
      const root = repository();
      const edited = 'A license of the repository’s own.\n';
      writeText(root, 'LICENSE', edited);
      writeManifest(root, recorded);
      const manifest = readManifest(root);

      await expect(
        capture(['add', '.editorconfig', 'LICENSE'], root),
      ).resolves.toStrictEqual({
        code: exitCode.failure,
        stderr: `repo-kit: LICENSE ${state}. Pass --force to replace it.\n`,
        stdout: '',
      });
      expect(readText(root, 'LICENSE')).toBe(edited);
      expect(readManifest(root)).toStrictEqual(manifest);
      expect(() => readText(root, '.editorconfig')).toThrow('ENOENT');
    },
  );

  it('replaces any file with --force', async () => {
    const root = repository();
    writeText(root, 'LICENSE', 'A license of the repository’s own.\n');

    await expect(
      capture(['add', '--force', 'LICENSE'], root),
    ).resolves.toHaveProperty(
      'stdout',
      'Replaced LICENSE, which differed from its template.\n',
    );
    expect(readText(root, 'LICENSE')).toBe(license());
  });

  it('refuses without a copyright holder, and names the flag', async () => {
    const root = temporaryRepository();

    await expect(capture(['add', 'LICENSE'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the copyright holder. Pass --holder <name>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
  });

  it('takes values from flags first, and records them', async () => {
    const root = repository();
    const values = { holder: 'Grace Hopper', year: '1952' };

    await expect(
      capture(
        ['add', 'LICENSE', '--holder', values.holder, '--year', values.year],
        root,
      ),
    ).resolves.toHaveProperty('code', exitCode.success);
    expect(readText(root, 'LICENSE')).toBe(license(values));
    expect(readManifest(root)).toHaveProperty(['manifest', 'values'], values);
  });

  it('writes the code owners from --codeowners, and records them', async () => {
    const root = repository();
    const owners = '@ada @octo-org/docs grace@example.com';

    await expect(
      capture(
        [
          'add',
          codeownersFile,
          '--codeowners',
          ` ${owners.replaceAll(' ', '  ')} `,
        ],
        root,
      ),
    ).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `Wrote ${codeownersFile}.\n`,
    });
    expect(readText(root, codeownersFile)).toBe(
      render(readTemplate(codeownersFile), { codeowners: owners }),
    );
    expect(readText(root, codeownersFile)).toContain(`\n* ${owners}\n`);
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values', 'codeowners'],
      owners,
    );
  });

  it('takes the code owners from the manifest once recorded', async () => {
    const root = repository();
    await capture(['add', codeownersFile, '--codeowners', '@ada'], root);
    rmSync(path.join(root, codeownersFile));

    await expect(
      capture(['add', codeownersFile], root),
    ).resolves.toHaveProperty('code', exitCode.success);
    expect(readText(root, codeownersFile)).toContain('\n* @ada\n');
  });

  it('refuses without the code owners, names the flag, and writes nothing', async () => {
    const root = repository();

    await expect(capture(['add', codeownersFile], root)).resolves.toStrictEqual(
      {
        code: exitCode.failure,
        stderr:
          'repo-kit: nothing gives the code owners. Pass --codeowners <owners>.\n',
        stdout: '',
      },
    );
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
    expect(() => readText(root, codeownersFile)).toThrow('ENOENT');
  });

  it('writes the address for conduct reports from --conduct, and records it', async () => {
    const root = repository();
    const address = 'conduct@example.com';

    await expect(
      capture(['add', codeOfConductFile, '--conduct', address], root),
    ).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `Wrote ${codeOfConductFile}.\n`,
    });
    expect(readText(root, codeOfConductFile)).toBe(
      render(readTemplate(codeOfConductFile), { conduct: address }),
    );
    expect(readText(root, codeOfConductFile)).toContain(
      `\n\n[${address}](mailto:${address})\n\n`,
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values', 'conduct'],
      address,
    );
  });

  it('refuses without the address for conduct reports, names the flag, and writes nothing', async () => {
    const root = repository();

    await expect(
      capture(['add', codeOfConductFile], root),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the address for conduct reports. Pass --conduct <email>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
    expect(() => readText(root, codeOfConductFile)).toThrow('ENOENT');
  });

  it('names every value the templates need and nothing gives, and writes nothing', async () => {
    const root = repository();

    await expect(
      capture(['add', codeownersFile, codeOfConductFile], root),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the code owners or the address for conduct reports. Pass --codeowners <owners> and --conduct <email>.\n',
      stdout: '',
    });
    expect(readManifest(root)).toStrictEqual({ kind: 'missing' });
    expect(() => readText(root, codeOfConductFile)).toThrow('ENOENT');
  });

  it('links the security policy to the repository its origin names on GitHub', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'git@github.com:ada/engine.git');

    await expect(capture(['add', securityFile], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `Wrote ${securityFile}.\n`,
    });
    expect(readText(root, securityFile)).toContain(reportingLink);
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values', 'repository'],
      'ada/engine',
    );
  });

  it('reads the origin remote after its insteadOf rewrite', async () => {
    const root = repository();
    git(root, 'config', 'url.git@github.com:.insteadOf', 'gh:');
    git(root, 'remote', 'add', 'origin', 'gh:ada/engine');
    await capture(['add', securityFile], root);

    expect(readText(root, securityFile)).toContain(reportingLink);
  });

  it('takes --repository over the origin remote', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'https://github.com/fork/engine.git');
    await capture(['add', securityFile, '--repository', 'ada/engine'], root);

    expect(readText(root, securityFile)).toContain(reportingLink);
  });

  it('refuses without a repository when the origin is not on GitHub', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'https://gitlab.com/ada/engine.git');

    await expect(capture(['add', securityFile], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the repository on GitHub. Pass --repository <owner/name>.\n',
      stdout: '',
    });
    expect(() => readText(root, securityFile)).toThrow('ENOENT');
  });

  it('titles the README with the name that its origin gives on GitHub, and records it', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'git@github.com:ada/engine.git');

    await expect(capture(['add', readmeFile], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `Wrote ${readmeFile}.\n`,
    });
    expect(readText(root, readmeFile).slice(0, readmeHead.length)).toBe(
      readmeHead,
    );
    expect(readManifest(root)).toHaveProperty(
      ['manifest', 'values', 'name'],
      'engine',
    );
  });

  it("takes the README's name from --repository", async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'https://gitlab.com/ada/engine.git');
    await capture(['add', readmeFile, '--repository', 'ada/engine'], root);

    expect(readText(root, readmeFile).slice(0, readmeHead.length)).toBe(
      readmeHead,
    );
  });

  it('titles the README with --name over the name on GitHub', async () => {
    const root = repository();
    git(root, 'remote', 'add', 'origin', 'git@github.com:ada/engine.git');
    await capture(['add', readmeFile, '--name', 'Analytical Engine'], root);

    expect(readText(root, readmeFile).split('\n', 1)).toStrictEqual([
      '# Analytical Engine',
    ]);
  });

  it('asks for the repository alone when nothing gives it, even with a name', async () => {
    const root = repository();
    const missing = {
      code: exitCode.failure,
      stderr:
        'repo-kit: nothing gives the repository on GitHub. Pass --repository <owner/name>.\n',
      stdout: '',
    };

    await expect(capture(['add', readmeFile], root)).resolves.toStrictEqual(
      missing,
    );
    await expect(
      capture(['add', readmeFile, '--name', 'engine'], root),
    ).resolves.toStrictEqual(missing);
    expect(() => readText(root, readmeFile)).toThrow('ENOENT');
  });

  it('takes recorded values before what it detects', async () => {
    const root = repository();
    const values = { holder: 'Grace Hopper', year: '1952' };
    writeManifest(root, { ...emptyManifest, values });
    await capture(['add', 'LICENSE'], root);

    expect(readText(root, 'LICENSE')).toBe(license(values));
  });

  it('writes at the root of the repository it runs in', async () => {
    const root = repository();
    const folder = path.join(root, 'docs');
    mkdirSync(folder);

    await expect(capture(['add', 'LICENSE'], folder)).resolves.toHaveProperty(
      'code',
      exitCode.success,
    );
    expect(readText(root, 'LICENSE')).toBe(license());
  });

  it('refuses to work with a manifest it cannot read', async () => {
    const root = repository();
    writeManifest(root, emptyManifest);
    writeText(root, manifestPath, '{}\n');

    await expect(capture(['add', 'LICENSE'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: `repo-kit: ${manifestPath} needs "version": 1.\n`,
      stdout: '',
    });
  });

  it.each([
    [[], 'add needs the path of a template'],
    [['CHANGELOG.md'], 'no template is written to "CHANGELOG.md"'],
    [['LICENSE', '--year', '26'], '--year needs four digits, not "26"'],
    [['LICENSE', '--holder', ' '], '--holder needs a name'],
    [['LICENSE', '--codeowners', ''], '--codeowners needs an owner'],
    [
      ['LICENSE', '--codeowners', '@ada,@grace'],
      '--codeowners needs each owner as @user, @org/team, or an email address, not "@ada,@grace"',
    ],
    [['LICENSE', '--conduct', ''], '--conduct needs an email address, not ""'],
    [
      ['LICENSE', '--conduct', 'conduct'],
      '--conduct needs an email address, not "conduct"',
    ],
    [
      ['LICENSE', '--conduct', 'conduct@localhost'],
      '--conduct needs an email address, not "conduct@localhost"',
    ],
    [
      ['LICENSE', '--conduct', 'con)duct@example.com'],
      '--conduct needs an email address, not "con)duct@example.com"',
    ],
    [
      ['LICENSE', '--name', ''],
      '--name needs one line of text with no space at either end, not ""',
    ],
    [
      ['LICENSE', '--name', ' engine'],
      '--name needs one line of text with no space at either end, not " engine"',
    ],
    [
      ['LICENSE', '--name', 'Analytical\nEngine'],
      '--name needs one line of text with no space at either end, not "Analytical\nEngine"',
    ],
    [
      ['LICENSE', '--repository', 'engine'],
      '--repository needs the repository as owner/name, not "engine"',
    ],
    [
      ['LICENSE', '--repository', 'https://github.com/ada/engine'],
      '--repository needs the repository as owner/name, not "https://github.com/ada/engine"',
    ],
    [['LICENSE', '--stacks', ''], '--stacks needs a stack'],
    [
      ['LICENSE', '--stacks', 'node,rust'],
      '--stacks needs each stack as docker, go, node, perl, python, react, or typescript, not "rust"',
    ],
    [
      ['LICENSE', '--stacks', 'node,'],
      '--stacks needs each stack as docker, go, node, perl, python, react, or typescript, not ""',
    ],
    [['LICENSE', '--yes'], '--yes applies only to init'],
  ])('rejects add %j as a usage error', async (argv, message) => {
    const result = await capture(['add', ...argv], repository());

    expect(result.code).toBe(exitCode.usage);

    const expected = `repo-kit: ${message}\n`;

    expect(result.stderr.slice(0, expected.length)).toBe(expected);
  });
});
