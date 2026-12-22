import { createInterface } from 'node:readline/promises';
import { PassThrough, Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';

import { terminalOf } from './terminal.ts';

const question = 'Go ahead? [y/N] ';

/**
 * Asks the question at a terminal that reads the given input, and returns the
 * answer with everything the terminal wrote.
 */
async function ask(
  input: readonly string[],
  isTerminal = false,
): Promise<{ readonly answer: string; readonly written: string }> {
  const output = new PassThrough();
  let written = '';
  output.on('data', (chunk) => {
    written += String(chunk);
  });
  const terminal = terminalOf(() =>
    createInterface({
      input: Readable.from(input),
      output,
      terminal: isTerminal,
    }),
  );
  const answer = await terminal.ask(question);
  return { answer, written };
}

describe('terminalOf', () => {
  it('writes the question and returns the line typed', async () => {
    await expect(ask(['yes\n'])).resolves.toStrictEqual({
      answer: 'yes',
      written: question,
    });
  });

  it('returns an empty answer when the input ends first', async () => {
    await expect(ask([])).resolves.toStrictEqual({
      answer: '',
      written: question,
    });
  });

  it('returns an empty answer for a line that never ends', async () => {
    await expect(ask(['yes'])).resolves.toHaveProperty('answer', '');
  });

  it('returns an empty answer for Ctrl-C at a terminal', async () => {
    const ctrlC = '\u{3}';

    await expect(ask([ctrlC], true)).resolves.toHaveProperty('answer', '');
  });
});
