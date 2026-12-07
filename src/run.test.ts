import { describe, expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { exitCode, type Output, run, usage } from './run.ts';

interface Result {
  readonly code: number;
  readonly stderr: string;
  readonly stdout: string;
}

/**
Runs the command and collects what it writes.
*/
function capture(argv: readonly string[]): Result {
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
  const code = run(argv, output);
  return { code, stderr, stdout };
}

describe('run', () => {
  it('prints the version', () => {
    expect(capture(['--version'])).toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${packageJson.version}\n`,
    });
  });

  it.each(['--help', '-h'])('prints the usage for %s', (flag) => {
    expect(capture([flag])).toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: usage,
    });
  });

  it('prints the usage as an error without a command', () => {
    expect(capture([])).toStrictEqual({
      code: exitCode.usage,
      stderr: usage,
      stdout: '',
    });
  });

  it('rejects an unknown option', () => {
    const result = capture(['--force']);

    expect(result.code).toBe(exitCode.usage);
    expect(result.stderr).toMatch(/^repo-kit: Unknown option '--force'/v);
    expect(result.stdout).toBe('');
  });

  it('rejects an unknown command', () => {
    expect(capture(['init'])).toStrictEqual({
      code: exitCode.usage,
      stderr: `repo-kit: unknown command "init"\n\n${usage}`,
      stdout: '',
    });
  });
});
