import { parseArgs } from 'node:util';

import packageJson from '../package.json' with { type: 'json' };

/**
Where the command writes: results to standard output, problems to standard
error.
*/
export interface Output {
  readonly stderr: (text: string) => void;
  readonly stdout: (text: string) => void;
}

/**
The exit codes of the command.
*/
export const exitCode = {
  /**
  The command did what was asked.
  */
  success: 0,
  /**
  The arguments were wrong. The usage follows on standard error.
  */
  usage: 2,
} as const;

/**
The help text.
*/
export const usage = `Usage: repo-kit [options]

Copies a standard set of config and community files into a repository
and reports when they drift. No commands are available yet.

Options:
  -h, --help  Print this help.
  --version   Print the version.
`;

type Arguments =
  | {
      readonly command: string | undefined;
      readonly help: boolean;
      readonly kind: 'parsed';
      readonly version: boolean;
    }
  | { readonly kind: 'invalid'; readonly message: string };

/**
Runs the command with its arguments, the ones after the script's path, and
returns the exit code.
*/
export function run(argv: readonly string[], output: Output): number {
  const parsed = parse(argv);
  if (parsed.kind === 'invalid') {
    output.stderr(`repo-kit: ${parsed.message}\n\n${usage}`);
    return exitCode.usage;
  }
  if (parsed.help) {
    output.stdout(usage);
    return exitCode.success;
  }
  if (parsed.version) {
    output.stdout(`${packageJson.version}\n`);
    return exitCode.success;
  }
  if (parsed.command === undefined) {
    output.stderr(usage);
    return exitCode.usage;
  }
  output.stderr(`repo-kit: unknown command "${parsed.command}"\n\n${usage}`);
  return exitCode.usage;
}

/**
Whether an error is parseArgs reporting arguments it cannot accept.
*/
function isArgumentError(error: unknown): error is TypeError {
  return (
    error instanceof TypeError &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code.startsWith('ERR_PARSE_ARGS_')
  );
}

function parse(argv: readonly string[]): Arguments {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      args: [...argv],
      options: {
        help: { short: 'h', type: 'boolean' },
        version: { type: 'boolean' },
      },
      strict: true,
    });
    return {
      command: positionals[0],
      help: values.help === true,
      kind: 'parsed',
      version: values.version === true,
    };
  } catch (error) {
    if (isArgumentError(error)) {
      return { kind: 'invalid', message: error.message };
    }
    throw error;
  }
}
