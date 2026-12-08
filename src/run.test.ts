import { describe, expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { exitCode } from './context.ts';
import { usage } from './run.ts';
import { templatePaths } from './templates.ts';
import { capture } from './testing.ts';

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

  it('names every template in the usage', () => {
    expect(usage).toContain(`Templates: ${templatePaths.join(', ')}\n`);
  });

  it('prints the usage as an error without a command', () => {
    expect(capture([])).toStrictEqual({
      code: exitCode.usage,
      stderr: usage,
      stdout: '',
    });
  });

  it('rejects an unknown option', () => {
    const result = capture(['--fast']);

    expect(result.code).toBe(exitCode.usage);
    expect(result.stderr).toMatch(/^repo-kit: Unknown option '--fast'/v);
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
