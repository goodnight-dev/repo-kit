#!/usr/bin/env node
import { run } from './run.ts';

// The arguments start after the paths of Node and of this script.
const firstArgument = 2;

process.exitCode = run(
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
    year: new Date().getFullYear().toString(),
  },
);
