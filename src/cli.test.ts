import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { exitCode } from './context.ts';
import { readText, temporaryRepository } from './testing.ts';

// Node runs the TypeScript source directly, the way npm runs the built bin.
const cli = fileURLToPath(new URL('cli.ts', import.meta.url));

function repositoryKit(directory: string, ...argv: readonly string[]) {
  return spawnSync(process.execPath, [cli, ...argv], {
    cwd: directory,
    encoding: 'utf8',
  });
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
    const year = new Date().getFullYear().toString();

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
});
