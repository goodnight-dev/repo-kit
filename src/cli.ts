#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';

import { run } from './run.ts';
import { terminalOf } from './terminal.ts';

// The arguments start after the paths of Node and of this script.
const firstArgument = 2;

process.exitCode = await run(
  process.argv.slice(firstArgument),
  {
    stderr: (text) => {
      process.stderr.write(text);
    },
    stdout: (text) => {
      process.stdout.write(text);
    },
  },
  {
    directory: process.cwd(),
    // Only someone at a terminal can answer a question. Anywhere else, such
    // as in CI, init refuses to go ahead without --yes.
    terminal: process.stdin.isTTY
      ? terminalOf(() =>
          createInterface({ input: process.stdin, output: process.stdout }),
        )
      : undefined,
    year: new Date().getFullYear().toString(),
  },
);
