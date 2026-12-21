#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

import { run } from './run.ts';
import { terminalOf } from './terminal.ts';

// The arguments start after the paths of Node and of this script.
const firstArgument = 2;

/**
 * Writes to standard output or standard error. Node ignores SIGPIPE, so when
 * the program reading the stream exits before it has read everything, as `true`
 * does at once and `head` does once it has its lines, the next write fails with
 * EPIPE. The listener ignores that failure and any later one, so the command
 * goes on to exit with its own code; any other write error still ends the
 * process. Node marks the stream unwritable only until the synchronous code
 * that made the failed write has finished, so the rest of that run of writes is
 * skipped, but a write after an `await` is tried again and fails the same way.
 */
function writerTo(name: 'stderr' | 'stdout'): (text: string) => void {
  const stream: Writable = process[name];
  stream.on('error', (error) => {
    if (!('code' in error) || error.code !== 'EPIPE') {
      throw error;
    }
  });
  return (text) => {
    if (stream.writable) {
      stream.write(text);
    }
  };
}

process.exitCode = await run(
  process.argv.slice(firstArgument),
  { stderr: writerTo('stderr'), stdout: writerTo('stdout') },
  {
    directory: process.cwd(),
    // Only someone at a terminal can answer a question. Anywhere else, such
    // as in CI, init refuses to go ahead without --yes.
    terminal: process.stdin.isTTY
      ? terminalOf(() =>
          createInterface({ input: process.stdin, output: process.stdout }),
        )
      : undefined,
    year: String(new Date().getFullYear()),
  },
);
