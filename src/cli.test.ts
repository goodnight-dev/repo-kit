import type { ChildProcess } from 'node:child_process';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };

import { exitCode } from './context.ts';
import { readText, temporaryRepository, writeText } from './testing.ts';

/**
 * The exit code of a run that had one of its output streams closed, null when a
 * signal ended it, and what it wrote to the other stream.
 */
interface ClosedRun {
  readonly code: ChildProcess['exitCode'];
  readonly written: string;
}

// Node runs the TypeScript source directly, the way npm runs the built bin.
const cli = fileURLToPath(new URL('cli.ts', import.meta.url));

function repositoryKit(directory: string, ...argv: readonly string[]) {
  return spawnSync(process.execPath, [cli, ...argv], {
    cwd: directory,
    encoding: 'utf8',
  });
}

/**
 * Runs the command with one of its output streams closed before it can write,
 * as when the program reading that stream has already exited.
 */
async function withClosed(
  closed: 'stderr' | 'stdout',
  directory: string,
  ...argv: readonly string[]
): Promise<ClosedRun> {
  const child = spawn(process.execPath, [cli, ...argv], {
    cwd: directory,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child[closed].destroy();
  const [written] = await Promise.all([
    text(closed === 'stdout' ? child.stderr : child.stdout),
    once(child, 'close'),
  ]);
  return { code: child.exitCode, written };
}

describe('repo-kit', () => {
  it('prints the version and exits with success', () => {
    const result = repositoryKit(process.cwd(), '--version');

    expect(result.status).toBe(exitCode.success);
    expect(result.stdout).toBe(`${packageJson.version}\n`);
  });

  it('exits with the usage code without a command', () => {
    expect(repositoryKit(process.cwd()).status).toBe(exitCode.usage);
  });

  it('writes this year into the license', () => {
    const root = temporaryRepository();
    const result = repositoryKit(root, 'add', '--holder', 'Ada', 'LICENSE');
    const year = String(new Date().getFullYear());

    expect(result.status).toBe(exitCode.success);
    expect(readText(root, 'LICENSE')).toContain(`Copyright (c) ${year} Ada\n`);
    expect(repositoryKit(root, 'check').stdout).toBe('LICENSE: current\n');
  });

  it('refuses to init without a terminal to ask at', () => {
    const root = temporaryRepository();
    const values = [
      '--codeowners',
      '@ada',
      '--conduct',
      'conduct@example.com',
      '--holder',
      'Ada',
      '--repository',
      'ada/engine',
    ];
    const result = repositoryKit(root, 'init', ...values);

    expect(result.status).toBe(exitCode.usage);
    expect(result.stderr).toContain('Pass --yes to go ahead without asking.');
    expect(repositoryKit(root, 'init', ...values, '--yes').status).toBe(
      exitCode.success,
    );
  });

  it('exits with success when the reader of standard output has exited', async () => {
    const result = await withClosed('stdout', process.cwd(), '--version');

    expect(result).toStrictEqual({ code: exitCode.success, written: '' });
  });

  it('still reports drift when the reader of standard output has exited', async () => {
    const root = temporaryRepository();
    repositoryKit(root, 'add', '--holder', 'Ada', 'LICENSE');
    writeText(root, 'LICENSE', 'Edited.\n');
    const result = await withClosed('stdout', root, 'check');

    expect(result).toStrictEqual({
      code: exitCode.failure,
      written: 'repo-kit: 1 copy is out of step with the templates.\n',
    });
  });

  it('exits with the usage code when the reader of standard error has exited', async () => {
    const result = await withClosed('stderr', process.cwd());

    expect(result).toStrictEqual({ code: exitCode.usage, written: '' });
  });
});
