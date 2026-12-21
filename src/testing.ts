import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Readable, Writable } from 'node:stream';
import { onTestFinished, vi } from 'vitest';

import type { Output } from './context.ts';
import { run } from './run.ts';
import { terminalOf } from './terminal.ts';

/** What a run of the command wrote, and its exit code. */
export interface Result {
  readonly code: number;
  readonly stderr: string;
  readonly stdout: string;
}

/**
 * The year the tests run the command in, so that what it writes does not depend
 * on the clock.
 */
export const testYear = '2026';

/**
 * Runs the command in a directory and collects what it writes. With an answer,
 * the command runs at a terminal where the answer is typed to any question, and
 * the question goes to standard output, as at a real terminal; without one,
 * standard input is not a terminal.
 */
export async function capture(
  argv: readonly string[],
  directory: string = process.cwd(),
  answer?: string,
): Promise<Result> {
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
  const terminal =
    answer === undefined
      ? undefined
      : terminalOf(() =>
          createInterface({
            input: Readable.from([`${answer}\n`]),
            output: new Writable({
              write: (chunk, _encoding, done) => {
                stdout += String(chunk);
                done();
              },
            }),
          }),
        );
  const code = await run(argv, output, {
    directory,
    terminal,
    year: testYear,
  });
  return { code, stderr, stdout };
}

/**
 * Runs git in a directory and returns what it prints. A failure throws, with
 * git's message.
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
 * The environment variables that point git at a repository of their own instead
 * of the one around its working directory, as git lists them. A git hook that
 * runs in a linked worktree sets GIT_DIR, and with it set, git in a test's
 * temporary folder would work on the repository that runs the hook.
 */
const repositoryVariables: readonly string[] = git(
  tmpdir(),
  'rev-parse',
  '--local-env-vars',
)
  .trim()
  .split('\n');

/** Reads a file of a repository. */
export function readText(root: string, file: string): string {
  return readFileSync(path.join(root, file), 'utf8');
}

/**
 * Makes an empty git repository in a new temporary folder, for the test that
 * calls it, and returns its path. Until the test ends, git reads no global or
 * system configuration, so the `user.name` of whoever runs the tests stays out
 * of them, and no variable in the environment points it at another repository,
 * such as the one a git hook runs in. The folder is removed when the test ends.
 */
export function temporaryRepository(): string {
  for (const name of repositoryVariables) {
    vi.stubEnv(name, undefined);
  }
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

/** Writes a file of a repository, and the folders it sits in. */
export function writeText(root: string, file: string, text: string): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, text);
}
