import { describe, expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };

import { exitCode } from './context.ts';
import { usage } from './run.ts';
import { templatePaths, templates } from './templates.ts';
import { capture } from './testing.ts';

/** The longest path of a template's copy, which the usage pads the rest to. */
const width = Math.max(...templatePaths.map((file) => file.length));

describe('run', () => {
  it('prints the version', async () => {
    await expect(capture(['--version'])).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: `${packageJson.version}\n`,
    });
  });

  it.each(['--help', '-h'])('prints the usage for %s', async (flag) => {
    await expect(capture([flag])).resolves.toStrictEqual({
      code: exitCode.success,
      stderr: '',
      stdout: usage,
    });
  });

  it.each(templates)('names $file in the usage, as $kind', ({ file, kind }) => {
    expect(usage).toContain(`\n  ${file.padEnd(width)}  ${kind}\n`);
  });

  it('prints the usage as an error without a command', async () => {
    await expect(capture([])).resolves.toStrictEqual({
      code: exitCode.usage,
      stderr: usage,
      stdout: '',
    });
  });

  it('rejects an unknown option', async () => {
    const result = await capture(['--fast']);

    expect(result.code).toBe(exitCode.usage);
    expect(result.stderr).toMatch(/^repo-kit: Unknown option '--fast'/v);
    expect(result.stdout).toBe('');
  });

  it('rejects an unknown command', async () => {
    await expect(capture(['install'])).resolves.toStrictEqual({
      code: exitCode.usage,
      stderr: `repo-kit: unknown command "install"\n\n${usage}`,
      stdout: '',
    });
  });
});
