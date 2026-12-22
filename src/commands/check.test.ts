import { rmSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { blobId } from '../blob.ts';
import { exitCode } from '../context.ts';
import type { Copy, Manifest } from '../manifest.ts';
import {
  emptyManifest,
  manifestPath,
  readManifest,
  writeManifest,
} from '../manifest.ts';
import {
  capture,
  git,
  readText,
  temporaryRepository,
  writeText,
} from '../testing.ts';

const dependabotFile = '.github/dependabot.yml';

const ownLicense = 'A license of the repository’s own.\n';

const pullRequestTemplate = '.github/PULL_REQUEST_TEMPLATE.md';

/** The copy that the repository's manifest records at a path. */
function copyOf(root: string, file: string): Copy {
  const copy = manifestOf(root).files[file];
  if (copy === undefined) {
    throw new Error(`The test repository did not record ${file}.`);
  }
  return copy;
}

/** The repository's manifest, which the test has written. */
function manifestOf(root: string): Manifest {
  const read = readManifest(root);
  if (read.kind !== 'read') {
    throw new Error(`The test repository's manifest is ${read.kind}.`);
  }
  return read.manifest;
}

/** Records a copy in the repository's manifest, replacing what it recorded. */
function record(root: string, file: string, copy: Copy): void {
  const manifest = manifestOf(root);
  writeManifest(root, {
    ...manifest,
    files: { ...manifest.files, [file]: copy },
  });
}

/** A repository with the three templates written and recorded. */
async function repository(): Promise<string> {
  const root = temporaryRepository();
  git(root, 'config', 'user.name', 'Ada Lovelace');
  await capture(
    [
      'add',
      '.editorconfig',
      'CODE_OF_CONDUCT.md',
      'LICENSE',
      '--conduct',
      'conduct@example.com',
    ],
    root,
  );
  return root;
}

describe('repo-kit check', () => {
  it('reports each copy as current', async () => {
    await expect(capture(['check'], await repository())).resolves.toStrictEqual(
      {
        code: exitCode.success,
        stderr: '',
        stdout:
          '.editorconfig: current\nCODE_OF_CONDUCT.md: current\nLICENSE: current\n',
      },
    );
  });

  it('fails on an unedited copy of an earlier version of its template', async () => {
    const root = await repository();
    const earlier = 'An earlier version of the license.\n';
    writeText(root, 'LICENSE', earlier);
    record(root, 'LICENSE', { blob: blobId(earlier), template: 'LICENSE' });

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 1 copy is out of step with the templates.\n',
      stdout:
        '.editorconfig: current\nCODE_OF_CONDUCT.md: current\nLICENSE: behind its template, and unedited: repo-kit add LICENSE updates it\n',
    });
  });

  it('fails on edited copies with no reason recorded', async () => {
    const root = await repository();
    writeText(root, 'LICENSE', ownLicense);
    writeText(root, '.editorconfig', 'root = true\n');

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 2 copies are out of step with the templates.\n',
      stdout:
        '.editorconfig: different from its template, with no reason recorded\nCODE_OF_CONDUCT.md: current\nLICENSE: different from its template, with no reason recorded\n',
    });
  });

  it('passes an edited copy with a recorded reason', async () => {
    const root = await repository();
    const written = copyOf(root, 'LICENSE');
    const reason = 'Licensed under Apache 2.0.';
    writeText(root, 'LICENSE', ownLicense);
    record(root, 'LICENSE', { ...written, reason });

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `.editorconfig: current\nCODE_OF_CONDUCT.md: current\nLICENSE: different from its template, for a recorded reason: ${reason}\n`,
    });
  });

  it('reads a checkout with CRLF line endings as current', async () => {
    const root = await repository();
    const license = readText(root, 'LICENSE');
    writeText(root, 'LICENSE', license.replaceAll('\n', '\r\n'));

    const { stdout } = await capture(['check'], root);

    expect(stdout).toContain('LICENSE: current\n');
  });

  it('fails on a recorded copy that is gone', async () => {
    const root = await repository();
    rmSync(path.join(root, 'LICENSE'));

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 1 copy is out of step with the templates.\n',
      stdout:
        '.editorconfig: current\nCODE_OF_CONDUCT.md: current\nLICENSE: missing\n',
    });
  });

  it('passes a seeded copy, whatever its text', async () => {
    const root = await repository();
    await capture(['add', pullRequestTemplate], root);
    writeText(
      root,
      pullRequestTemplate,
      'A template of the repository’s own.\n',
    );

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `.editorconfig: current\n${pullRequestTemplate}: seeded, so its text is the repository's own\nCODE_OF_CONDUCT.md: current\nLICENSE: current\n`,
    });
  });

  it('fails on a seeded copy that is gone', async () => {
    const root = await repository();
    await capture(['add', pullRequestTemplate], root);
    rmSync(path.join(root, pullRequestTemplate));

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 1 copy is out of step with the templates.\n',
      stdout: `.editorconfig: current\n${pullRequestTemplate}: missing\nCODE_OF_CONDUCT.md: current\nLICENSE: current\n`,
    });
  });

  it('compares a copy with its template for the recorded stacks', async () => {
    const root = temporaryRepository();
    writeManifest(root, { ...emptyManifest, stacks: ['node'] });
    await capture(['add', dependabotFile], root);

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${dependabotFile}: current\n`,
    });
  });

  it('fails on an unedited copy once the recorded stacks change', async () => {
    const root = temporaryRepository();
    writeManifest(root, { ...emptyManifest, stacks: ['node'] });
    await capture(['add', dependabotFile], root);
    writeManifest(root, { ...manifestOf(root), stacks: ['go', 'node'] });

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: 'repo-kit: 1 copy is out of step with the templates.\n',
      stdout: `${dependabotFile}: behind its template, and unedited: repo-kit add ${dependabotFile} updates it\n`,
    });
  });

  it('fails on a copy of a template this release does not have', async () => {
    const root = await repository();
    writeText(root, 'NOTICE', 'A notice.\n');
    record(root, 'NOTICE', { blob: blobId('A notice.\n'), template: 'NOTICE' });
    const result = await capture(['check'], root);

    expect(result.code).toBe(exitCode.failure);
    expect(result.stdout).toContain(
      'NOTICE: written from NOTICE, which is not a template in this release of repo-kit\n',
    );
  });

  it('fails when the manifest has no value for a placeholder', async () => {
    const root = await repository();
    writeManifest(root, { ...manifestOf(root), values: { year: '2026' } });
    const result = await capture(['check'], root);

    expect(result.code).toBe(exitCode.failure);
    expect(result.stdout).toContain(
      'CODE_OF_CONDUCT.md: its template needs a value for {conduct}, and the manifest has none\n',
    );
    expect(result.stdout).toContain(
      'LICENSE: its template needs a value for {holder}, and the manifest has none\n',
    );
  });

  it('fails without a manifest, and names init and audit', async () => {
    await expect(
      capture(['check'], temporaryRepository()),
    ).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: `repo-kit: no manifest at ${manifestPath}. repo-kit init starts one, and repo-kit audit compares the repository with the templates without one.\n`,
      stdout: '',
    });
  });

  it('fails on a manifest it cannot read', async () => {
    const root = await repository();
    writeText(root, manifestPath, '{"version": 1, "files": {}}\n');

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.failure,
      stderr: `repo-kit: ${manifestPath} needs "values", an object of strings.\n`,
      stdout: '',
    });
  });

  it('passes a manifest that records no copies', async () => {
    const root = temporaryRepository();
    writeManifest(root, emptyManifest);

    await expect(capture(['check'], root)).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${manifestPath} records no copies.\n`,
    });
  });

  it.each([
    [['LICENSE'], 'check takes no files'],
    [['--force'], '--force applies only to add'],
    [['--year', '2026'], '--year applies only to add, audit, and init'],
    [
      ['--codeowners', '@ada'],
      '--codeowners applies only to add, audit, and init',
    ],
    [
      ['--conduct', 'conduct@example.com'],
      '--conduct applies only to add, audit, and init',
    ],
    [['--name', 'engine'], '--name applies only to add, audit, and init'],
    [
      ['--repository', 'ada/engine'],
      '--repository applies only to add, audit, and init',
    ],
    [['--stacks', 'node'], '--stacks applies only to add, audit, and init'],
    [['--yes'], '--yes applies only to init'],
  ])('rejects check %j as a usage error', async (argv, message) => {
    const result = await capture(['check', ...argv], temporaryRepository());

    expect(result.code).toBe(exitCode.usage);
    expect(result.stderr.startsWith(`repo-kit: ${message}\n`)).toBe(true);
  });
});
