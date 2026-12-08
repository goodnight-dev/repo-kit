import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import path from 'node:path';
import { onTestFinished, vi } from 'vitest';

import type { Output } from './context.ts';

import { run } from './run.ts';

/**
What a run of the command wrote, and its exit code.
*/
export interface Result {
  readonly code: number;
  readonly stderr: string;
  readonly stdout: string;
}

/**
The year the tests run the command in, so that what it writes does not depend
on the clock.
*/
export const testYear = '2026';

/**
Runs the command in a directory and collects what it writes.
*/
export function capture(
  argv: readonly string[],
  directory: string = process.cwd(),
): Result {
  let stderr = '';
  let stdout = '';
  const output: Output = {
    stderr: (text) => {
      stderr += text;
    },
    stdout: (text) => {
      stdout += text;
    },
  };
  const code = run(argv, output, { directory, year: testYear });
  return { code, stderr, stdout };
}

/**
Runs git in a directory and returns what it prints. A failure throws, with
git's message.
*/
export function git(
  directory: string,
  ...gitArguments: readonly string[]
): string {
  const result = spawnSync('git', gitArguments, {
    cwd: directory,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`git ${gitArguments.join(' ')}: ${result.stderr}`);
  }
  return result.stdout;
}

/**
Reads a file of a repository.
*/
export function readText(root: string, file: string): string {
  return readFileSync(path.join(root, file), 'utf8');
}

/**
Makes an empty git repository in a new temporary folder, for the test that
calls it, and returns its path. Until the test ends, git reads no global or
system configuration, so the `user.name` of whoever runs the tests stays out
of them. The folder is removed when the test ends.
*/
export function temporaryRepository(): string {
  vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
  const directory = mkdtempSync(path.join(tmpdir(), 'repo-kit-'));
  onTestFinished(() => {
    vi.unstubAllEnvs();
    rmSync(directory, { force: true, recursive: true });
  });
  git(directory, 'init', '--quiet');
  return directory;
}

/**
Writes a file of a repository.
*/
export function writeText(root: string, file: string, text: string): void {
  writeFileSync(path.join(root, file), text);
}
