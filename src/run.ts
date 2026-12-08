import { parseArgs } from 'node:util';

import packageJson from '../package.json' with { type: 'json' };
import { add, type AddOptions } from './commands/add.ts';
import { check } from './commands/check.ts';
import { type Context, exitCode, type Output } from './context.ts';
import { topLevel } from './git.ts';
import { isTemplatePath } from './templates.ts';

/**
The help text.
*/
export const usage = `Usage: repo-kit <command> [options]

Copies a standard set of config and community files into a repository
and reports when they drift.

Commands:
  add <file>...  Write each template named, and record it in
                 .repo-kit/manifest.json.
  check          Report whether each recorded copy matches its template.

Templates: .editorconfig, CODE_OF_CONDUCT.md, LICENSE

Options for add:
  --holder <name>  The copyright holder. Default: the recorded value, or
                   git's user.name.
  --year <year>    The year. Default: the recorded value, or this year.
  --force          Replace a file that differs from its template.

Options:
  -h, --help  Print this help.
  --version   Print the version.
`;

/**
Where and when the command runs.
*/
export interface Environment {
  /**
  The directory the command started in.
  */
  readonly directory: string;
  /**
  The current year, as four digits.
  */
  readonly year: string;
}

/**
What the arguments ask for.
*/
type Command =
  | { readonly kind: 'add'; readonly options: AddOptions }
  | { readonly kind: 'check' }
  | { readonly kind: 'help' }
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'none' }
  | { readonly kind: 'version' };

/**
The options as parseArgs returns them.
*/
interface Flags {
  readonly force?: boolean | undefined;
  readonly help?: boolean | undefined;
  readonly holder?: string | undefined;
  readonly version?: boolean | undefined;
  readonly year?: string | undefined;
}

/**
A year, as four digits.
*/
const yearPattern = /^\d{4}$/v;

/**
Runs the command with its arguments, the ones after the script's path, and
returns the exit code.
*/
export function run(
  argv: readonly string[],
  output: Output,
  environment: Environment,
): number {
  const command = parse(argv);
  if (command.kind === 'invalid') {
    output.stderr(`repo-kit: ${command.message}\n\n${usage}`);
    return exitCode.usage;
  }
  if (command.kind === 'none') {
    output.stderr(usage);
    return exitCode.usage;
  }
  if (command.kind === 'help') {
    output.stdout(usage);
    return exitCode.success;
  }
  if (command.kind === 'version') {
    output.stdout(`${packageJson.version}\n`);
    return exitCode.success;
  }
  const context = contextOf(output, environment);
  return command.kind === 'add'
    ? add(command.options, context)
    : check(context);
}

function addCommand(files: readonly string[], flags: Flags): Command {
  if (files.length === 0) {
    return invalid('add needs the path of a template');
  }
  const unknown = files.find((file) => !isTemplatePath(file));
  if (unknown !== undefined) {
    return invalid(`no template is written to "${unknown}"`);
  }
  if (flags.holder?.trim() === '') {
    return invalid('--holder needs a name');
  }
  if (flags.year !== undefined && !yearPattern.test(flags.year)) {
    return invalid(`--year needs four digits, not "${flags.year}"`);
  }
  return {
    kind: 'add',
    options: {
      force: flags.force === true,
      paths: [...new Set(files)],
      values: {
        ...(flags.holder !== undefined && { holder: flags.holder }),
        ...(flags.year !== undefined && { year: flags.year }),
      },
    },
  };
}

function checkCommand(files: readonly string[], flags: Flags): Command {
  if (files.length > 0) {
    return invalid('check takes no files');
  }
  const flag = (['force', 'holder', 'year'] as const).find(
    (name) => flags[name] !== undefined,
  );
  return flag === undefined
    ? { kind: 'check' }
    : invalid(`--${flag} applies only to add`);
}

function commandOf(positionals: readonly string[], flags: Flags): Command {
  if (flags.help === true) {
    return { kind: 'help' };
  }
  if (flags.version === true) {
    return { kind: 'version' };
  }
  const [name, ...files] = positionals;
  switch (name) {
    case 'add': {
      return addCommand(files, flags);
    }
    case 'check': {
      return checkCommand(files, flags);
    }
    case undefined: {
      return { kind: 'none' };
    }
    default: {
      return invalid(`unknown command "${name}"`);
    }
  }
}

/**
What a command runs with: the repository is the git work tree the command
started in.
*/
function contextOf(output: Output, environment: Environment): Context {
  return {
    output,
    root: topLevel(environment.directory) ?? environment.directory,
    year: environment.year,
  };
}

function invalid(message: string): Command {
  return { kind: 'invalid', message };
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

function parse(argv: readonly string[]): Command {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      args: [...argv],
      options: {
        force: { type: 'boolean' },
        help: { short: 'h', type: 'boolean' },
        holder: { type: 'string' },
        version: { type: 'boolean' },
        year: { type: 'string' },
      },
      strict: true,
    });
    return commandOf(positionals, values);
  } catch (error) {
    if (isArgumentError(error)) {
      return invalid(error.message);
    }
    throw error;
  }
}
