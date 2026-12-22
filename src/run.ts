import { parseArgs } from 'node:util';

import packageJson from '../package.json' with { type: 'json' };

import type { AddOptions } from './commands/add.ts';
import { add } from './commands/add.ts';
import type { AuditOptions } from './commands/audit.ts';
import { audit } from './commands/audit.ts';
import { check } from './commands/check.ts';
import type { InitOptions } from './commands/init.ts';
import { init } from './commands/init.ts';
import type { Context, Output } from './context.ts';
import { exitCode } from './context.ts';
import { topLevel } from './git.ts';
import { isRepository } from './github.ts';
import type { Values } from './placeholders.ts';
import type { Stack } from './stacks.ts';
import { isStack, sortedStacks, stackNames } from './stacks.ts';
import { isTemplatePath } from './templates.ts';
import type { Terminal } from './terminal.ts';

/** The help text. */
export const usage = `Usage: repo-kit <command> [options]

Copies a standard set of config and community files into a repository
and reports when they drift.

Commands:
  add <file>...  Write each template named, and record it in
                 .repo-kit/manifest.json.
  audit          Report how each file compares with its template, and write
                 nothing.
  check          Report whether each recorded copy matches its template.
  init           Write each template that is missing, keep each file the
                 repository already has, and record them all in
                 .repo-kit/manifest.json.

Templates:
  .editorconfig                               synced
  .gitattributes                              synced
  .github/CODEOWNERS                          synced
  .github/ISSUE_TEMPLATE/bug_report.yml       synced
  .github/ISSUE_TEMPLATE/config.yml           synced
  .github/ISSUE_TEMPLATE/feature_request.yml  synced
  .github/ISSUE_TEMPLATE/task.yml             synced
  .github/PULL_REQUEST_TEMPLATE.md            seeded
  .github/dependabot.yml                      synced
  CODE_OF_CONDUCT.md                          synced
  CONTRIBUTING.md                             seeded
  LICENSE                                     synced
  README.md                                   seeded
  SECURITY.md                                 seeded
check and audit compare a synced copy with its template. A seeded copy is
the repository's own once written, so they only look for it.

Options for add, audit, and init:
  --codeowners <owners>      The code owners of every path, such as
                             "@user @org/team". Default: the recorded value.
  --conduct <email>          The address for conduct reports, such as
                             conduct@example.com. Default: the recorded value.
  --holder <name>            The copyright holder. Default: the recorded
                             value, or git's user.name.
  --name <text>              The repository's name, as its README's title.
                             Default: the recorded value, or its name on
                             GitHub.
  --repository <owner/name>  The repository on GitHub. Default: the recorded
                             value, or what an origin remote on GitHub names.
  --stacks <names>           The repository's stacks, such as node,go, from
                             docker, go, node, perl, python, react, and
                             typescript. Default: the recorded stacks, or
                             those found at the repository's root.
  --year <year>              The year. Default: the recorded value, or this
                             year.

Options for add:
  --force  Replace a file that differs from its template.

Options for init:
  --yes  Go ahead without asking first.

Options:
  -h, --help  Print this help.
  --version   Print the version.
`;

/** Where and when the command runs. */
export interface Environment {
  /** The directory the command started in. */
  readonly directory: string;
  /**
   * The terminal the command runs in, where `init` asks before it writes, or
   * nothing when standard input is not a terminal.
   */
  readonly terminal: Terminal | undefined;
  /** The current year, as four digits. */
  readonly year: string;
}

/** What the arguments ask for. */
type Command =
  | { readonly kind: 'add'; readonly options: AddOptions }
  | { readonly kind: 'audit'; readonly options: AuditOptions }
  | { readonly kind: 'check' }
  | { readonly kind: 'help' }
  | { readonly kind: 'init'; readonly options: InitOptions }
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'none' }
  | { readonly kind: 'version' };

/** A command that a repository runs, as its name. */
type CommandName = 'add' | 'audit' | 'check' | 'init';

/** The options as parseArgs returns them. */
interface Flags {
  readonly codeowners?: string | undefined;
  readonly conduct?: string | undefined;
  readonly force?: boolean | undefined;
  readonly help?: boolean | undefined;
  readonly holder?: string | undefined;
  readonly name?: string | undefined;
  readonly repository?: string | undefined;
  readonly stacks?: string | undefined;
  readonly version?: boolean | undefined;
  readonly year?: string | undefined;
  readonly yes?: boolean | undefined;
}

/** The values that flags give, or why a flag cannot give one. */
type Given =
  | { readonly kind: 'given'; readonly values: Values }
  | { readonly kind: 'invalid'; readonly message: string };

/**
 * The values and the stacks that flags give, or why a flag cannot give its
 * part.
 */
type GivenOptions =
  | {
      readonly kind: 'given';
      readonly stacks: readonly Stack[] | undefined;
      readonly values: Values;
    }
  | { readonly kind: 'invalid'; readonly message: string };

/** The stacks that `--stacks` gives, if given, or why it cannot give them. */
type GivenStacks =
  | { readonly kind: 'given'; readonly stacks: readonly Stack[] | undefined }
  | { readonly kind: 'invalid'; readonly message: string };

/** An option that only some commands take. */
type OptionName =
  | 'codeowners'
  | 'conduct'
  | 'force'
  | 'holder'
  | 'name'
  | 'repository'
  | 'stacks'
  | 'year'
  | 'yes';

/** The commands that take each option. */
const commandsTaking: Readonly<Record<OptionName, readonly CommandName[]>> = {
  codeowners: ['add', 'audit', 'init'],
  conduct: ['add', 'audit', 'init'],
  force: ['add'],
  holder: ['add', 'audit', 'init'],
  name: ['add', 'audit', 'init'],
  repository: ['add', 'audit', 'init'],
  stacks: ['add', 'audit', 'init'],
  year: ['add', 'audit', 'init'],
  yes: ['init'],
};

const optionNames: readonly OptionName[] = [
  'codeowners',
  'conduct',
  'force',
  'holder',
  'name',
  'repository',
  'stacks',
  'year',
  'yes',
];

/** Names joined with a comma and a final "and": add, audit, and init. */
const conjunction = new Intl.ListFormat('en', { type: 'conjunction' });

/** The stacks, as a choice of one, for a message that names them all. */
const stackChoice = new Intl.ListFormat('en', { type: 'disjunction' }).format(
  stackNames,
);

/** A name a heading holds as it is: one line, with no space at either end. */
const namePattern = /^\S(?:.*\S)?$/v;

/**
 * A code owner as GitHub reads one in CODEOWNERS: a user, such as `@octocat`; a
 * team, such as `@octo-org/docs`; or an email address.
 */
const ownerPattern = /^(?:@[\w\-]+(?:\/[\w\-.]+)?|[^\s@]+@[^\s@]+)$/v;

/**
 * An email address that a Markdown link can hold as it is: a local part of
 * letters, digits, and `._%+-`, then a domain with at least one dot.
 */
const addressPattern = /^[\w%+\-.]+@[\d\-a-z]+(?:\.[\d\-a-z]+)+$/iv;

/** A year, as four digits. */
const yearPattern = /^\d{4}$/v;

/**
 * Runs the command with its arguments, the ones after the script's path, and
 * returns the exit code.
 */
export async function run(
  argv: readonly string[],
  output: Output,
  environment: Environment,
): Promise<number> {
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
  if (command.kind === 'audit') {
    return audit(command.options, context);
  }
  if (command.kind === 'init') {
    return await init(command.options, context, environment.terminal);
  }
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
  const misplaced = misplacedOption('add', flags);
  if (misplaced !== undefined) {
    return misplaced;
  }
  const given = givenOptions(flags);
  return given.kind === 'invalid'
    ? given
    : {
        kind: 'add',
        options: {
          force: flags.force ?? false,
          paths: [...new Set(files)],
          stacks: given.stacks,
          values: given.values,
        },
      };
}

function auditCommand(files: readonly string[], flags: Flags): Command {
  if (files.length > 0) {
    return invalid('audit takes no files');
  }
  const misplaced = misplacedOption('audit', flags);
  if (misplaced !== undefined) {
    return misplaced;
  }
  const given = givenOptions(flags);
  return given.kind === 'invalid'
    ? given
    : {
        kind: 'audit',
        options: { stacks: given.stacks, values: given.values },
      };
}

function checkCommand(files: readonly string[], flags: Flags): Command {
  return files.length > 0
    ? invalid('check takes no files')
    : (misplacedOption('check', flags) ?? { kind: 'check' });
}

function commandOf(positionals: readonly string[], flags: Flags): Command {
  if (flags.help ?? false) {
    return { kind: 'help' };
  }
  if (flags.version ?? false) {
    return { kind: 'version' };
  }
  const [name, ...files] = positionals;
  switch (name) {
    case 'add': {
      return addCommand(files, flags);
    }
    case 'audit': {
      return auditCommand(files, flags);
    }
    case 'check': {
      return checkCommand(files, flags);
    }
    case 'init': {
      return initCommand(files, flags);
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
 * What a command runs with: the repository is the git work tree the command
 * started in.
 */
function contextOf(output: Output, environment: Environment): Context {
  return {
    output,
    root: topLevel(environment.directory) ?? environment.directory,
    year: environment.year,
  };
}

/**
 * The value a flag gives, when it has the form the value takes, or why it does
 * not, with the form in words.
 */
function givenMatching(
  name: 'conduct' | 'name' | 'repository' | 'year',
  text: string | undefined,
  form: {
    readonly isValid: (text: string) => boolean;
    readonly words: string;
  },
): Given {
  if (text === undefined) {
    return { kind: 'given', values: {} };
  }
  return form.isValid(text)
    ? { kind: 'given', values: { [name]: text } }
    : {
        kind: 'invalid',
        message: `--${name} needs ${form.words}, not "${text}"`,
      };
}

/** The values and the stacks that the flags give, or why one cannot. */
function givenOptions(flags: Flags): GivenOptions {
  const given = givenValues(flags);
  if (given.kind === 'invalid') {
    return given;
  }
  const stacks = givenStacks(flags.stacks);
  return stacks.kind === 'invalid'
    ? stacks
    : { kind: 'given', stacks: stacks.stacks, values: given.values };
}

/**
 * The code owners that `--codeowners` gives, with one space between each, or
 * why it cannot give them.
 */
function givenOwners(text: string | undefined): Given {
  if (text === undefined) {
    return { kind: 'given', values: {} };
  }
  const trimmed = text.trim();
  if (trimmed === '') {
    return { kind: 'invalid', message: '--codeowners needs an owner' };
  }
  const owners = trimmed.split(/\s+/v);
  const wrongOwner = owners.find((owner) => !ownerPattern.test(owner));
  return wrongOwner === undefined
    ? { kind: 'given', values: { codeowners: owners.join(' ') } }
    : {
        kind: 'invalid',
        message: `--codeowners needs each owner as @user, @org/team, or an email address, not "${wrongOwner}"`,
      };
}

/**
 * The stacks that `--stacks` gives, separated by commas, sorted by name and
 * each once, or why it cannot give them.
 */
function givenStacks(text: string | undefined): GivenStacks {
  if (text === undefined) {
    return { kind: 'given', stacks: undefined };
  }
  if (text.trim() === '') {
    return { kind: 'invalid', message: '--stacks needs a stack' };
  }
  const names = text.split(',').map((name) => name.trim());
  const unknown = names.find((name) => !isStack(name));
  return unknown === undefined
    ? {
        kind: 'given',
        stacks: sortedStacks(names.filter((name) => isStack(name))),
      }
    : {
        kind: 'invalid',
        message: `--stacks needs each stack as ${stackChoice}, not "${unknown}"`,
      };
}

/**
 * The values that `--codeowners`, `--conduct`, `--holder`, `--name`,
 * `--repository`, and `--year` give, or why one of them cannot give its value.
 */
function givenValues(flags: Flags): Given {
  if (flags.holder?.trim() === '') {
    return { kind: 'invalid', message: '--holder needs a name' };
  }
  const holder: Given = {
    kind: 'given',
    values: flags.holder === undefined ? {} : { holder: flags.holder },
  };
  const given = [
    givenOwners(flags.codeowners),
    givenMatching('conduct', flags.conduct, {
      isValid: (text) => addressPattern.test(text),
      words: 'an email address',
    }),
    givenMatching('name', flags.name, {
      isValid: (text) => namePattern.test(text),
      words: 'one line of text with no space at either end',
    }),
    givenMatching('repository', flags.repository, {
      isValid: isRepository,
      words: 'the repository as owner/name',
    }),
    givenMatching('year', flags.year, {
      isValid: (text) => yearPattern.test(text),
      words: 'four digits',
    }),
    holder,
  ];
  const values: Record<string, string> = {};
  for (const result of given) {
    if (result.kind === 'invalid') {
      return result;
    }
    Object.assign(values, result.values);
  }
  return { kind: 'given', values };
}

function initCommand(files: readonly string[], flags: Flags): Command {
  if (files.length > 0) {
    return invalid('init takes no files');
  }
  const misplaced = misplacedOption('init', flags);
  if (misplaced !== undefined) {
    return misplaced;
  }
  const given = givenOptions(flags);
  return given.kind === 'invalid'
    ? given
    : {
        kind: 'init',
        options: {
          stacks: given.stacks,
          values: given.values,
          yes: flags.yes ?? false,
        },
      };
}

function invalid(message: string): Command {
  return { kind: 'invalid', message };
}

/** Whether an error is parseArgs reporting arguments it cannot accept. */
function isArgumentError(error: unknown): error is TypeError {
  return (
    error instanceof TypeError &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code.startsWith('ERR_PARSE_ARGS_')
  );
}

/** An option given to a command that does not take it, as a usage error. */
function misplacedOption(
  command: CommandName,
  flags: Flags,
): Command | undefined {
  const option = optionNames.find(
    (name) =>
      flags[name] !== undefined && !commandsTaking[name].includes(command),
  );
  return option === undefined
    ? undefined
    : invalid(
        `--${option} applies only to ${conjunction.format(commandsTaking[option])}`,
      );
}

function parse(argv: readonly string[]): Command {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      args: [...argv],
      options: {
        codeowners: { type: 'string' },
        conduct: { type: 'string' },
        force: { type: 'boolean' },
        help: { short: 'h', type: 'boolean' },
        holder: { type: 'string' },
        name: { type: 'string' },
        repository: { type: 'string' },
        stacks: { type: 'string' },
        version: { type: 'boolean' },
        year: { type: 'string' },
        yes: { type: 'boolean' },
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
