import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from '../blob.ts';
import type { Context } from '../context.ts';
import { exitCode } from '../context.ts';
import type { Manifest } from '../manifest.ts';
import {
  emptyManifest,
  manifestPath,
  readManifest,
  writeManifest,
} from '../manifest.ts';
import type { Values } from '../placeholders.ts';
import {
  missingValues,
  placeholderNames,
  render,
  resolveValues,
} from '../placeholders.ts';
import { markdownInPlace } from '../report.ts';
import type { ResolvedStacks, Stack } from '../stacks.ts';
import { foundAtRoot } from '../stacks.ts';
import {
  isSeeded,
  markdownInPlaceOf,
  templatePaths,
  templatesFor,
} from '../templates.ts';
import type { Terminal } from '../terminal.ts';

/** What `init` is asked to do. */
export interface InitOptions {
  /** The stacks given as a flag, which take the place of the recorded ones. */
  readonly stacks: readonly Stack[] | undefined;
  /** Values given as flags, which take the place of the recorded ones. */
  readonly values: Values;
  /** Go ahead without asking first. */
  readonly yes: boolean;
}

/**
 * A form that `init` leaves out, since the repository keeps a Markdown template
 * of the same name in its place. `init` writes and records nothing for it.
 */
interface LeftOut {
  readonly file: string;
  /** The Markdown template's path. */
  readonly markdown: string;
}

/** What `init` found to do, before it does any of it. */
type Plan =
  | { readonly kind: 'done'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string }
  | {
      readonly kind: 'planned';
      readonly left: readonly LeftOut[];
      readonly manifest: Manifest;
      readonly stacks: ResolvedStacks;
      readonly steps: readonly Step[];
      readonly values: Values;
    };

/**
 * What `init` does with one template's file: write it where it is missing,
 * record it where it matches the template, or keep it as it is where it
 * differs. A seeded file the repository has is its own, whatever its text, so
 * `init` records it as it is. Each is recorded with the template's text (ADR
 * 0010).
 */
interface Step {
  readonly file: string;
  readonly kind: 'keep' | 'own' | 'record' | 'write';
  /** The template's text, rendered with the repository's values. */
  readonly text: string;
}

/** The question `init` asks before it writes. */
const question = 'Go ahead? [y/N] ';

/** What `init` did with each file, in words. */
const outcomes: Readonly<Record<Step['kind'], (file: string) => string>> = {
  keep: (file) => `Kept ${file}, which differs from its template.`,
  own: (file) =>
    `Recorded ${file} as the repository's own, since it is seeded.`,
  record: (file) => `Recorded ${file}, which already matches its template.`,
  write: (file) => `Wrote ${file}.`,
};

/** Each step as `init` lists it before it asks. */
const intents: Readonly<Record<Step['kind'], string>> = {
  keep: 'differs from its template, so init keeps it as it is',
  own: "seeded, so init records it as the repository's own",
  record: 'already matches its template',
  write: 'missing, so init writes it from its template',
};

/**
 * Writes each template whose file is missing, with the parts for the
 * repository's stacks, keeps each file the repository already has, and records
 * them all and the stacks in the manifest. A copy the manifest already records
 * stays as it is, and a form that the repository keeps a Markdown template in
 * place of stays out. Unless `--yes` says to go ahead, it lists what it will do
 * and asks first, and without a terminal to ask at, it writes nothing.
 */
export async function init(
  options: InitOptions,
  context: Context,
  terminal: Terminal | undefined,
): Promise<number> {
  const plan = planOf(options, context);
  if (plan.kind === 'failed') {
    context.output.stderr(`repo-kit: ${plan.message}\n`);
    return exitCode.failure;
  }
  if (plan.kind === 'done') {
    context.output.stdout(`${plan.message}\n`);
    return exitCode.success;
  }
  if (!options.yes) {
    if (terminal === undefined) {
      context.output.stderr(
        'repo-kit: init asks before it writes, and standard input is not a terminal. Pass --yes to go ahead without asking.\n',
      );
      return exitCode.usage;
    }
    context.output.stdout(listing(plan));
    if (!isYes(await terminal.ask(question))) {
      context.output.stdout('Wrote nothing.\n');
      return exitCode.success;
    }
  }
  carryOut(plan, context);
  return exitCode.success;
}

/**
 * Writes the missing files, records every file and the stacks, and says what
 * happened to each file, what stacks it found, and which forms it left out.
 */
function carryOut(
  plan: Extract<Plan, { readonly kind: 'planned' }>,
  context: Context,
): void {
  if (plan.stacks.isFound) {
    context.output.stdout(`Found ${foundAtRoot(plan.stacks.stacks)}.\n`);
  }
  for (const { file, kind, text } of plan.steps) {
    if (kind === 'write') {
      const target = path.join(context.root, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, text);
    }
    context.output.stdout(`${outcomes[kind](file)}\n`);
  }
  for (const { file, markdown } of plan.left) {
    context.output.stdout(`Left out ${file}, ${markdownInPlace(markdown)}.\n`);
  }
  const copies = plan.steps.map(
    ({ file, text }) => [file, { blob: blobId(text), template: file }] as const,
  );
  writeManifest(context.root, {
    files: { ...plan.manifest.files, ...Object.fromEntries(copies) },
    stacks: plan.stacks.stacks,
    values: plan.values,
  });
  if (plan.steps.some(({ kind }) => kind === 'keep')) {
    context.output.stdout(
      'repo-kit check reports each kept file as different from its template.\n',
    );
  }
}

/** Whether an answer agrees: y or yes, in any case. */
function isYes(answer: string): boolean {
  return /^\s*y(?:es)?\s*$/iv.test(answer);
}

/** Each form that `init` leaves out, as a line of its own, without its break. */
function leftOutLines(left: readonly LeftOut[]): readonly string[] {
  return left.map(
    ({ file, markdown }) => `  ${file}: missing, ${markdownInPlace(markdown)}`,
  );
}

/**
 * What `init` will do with each file, which it lists before it asks, after the
 * stacks it found, if it looked for them, and then the forms it leaves out.
 */
function listing({
  left,
  stacks,
  steps,
}: Extract<Plan, { readonly kind: 'planned' }>): string {
  const found = stacks.isFound
    ? `init found ${foundAtRoot(stacks.stacks)}. Pass --stacks to name them instead.\n`
    : '';
  const lines = steps.map(({ file, kind }) => `  ${file}: ${intents[kind]}\n`);
  const leaving =
    left.length === 0
      ? ''
      : `init will leave out these forms:\n${leftOutLines(left)
          .map((line) => `${line}\n`)
          .join('')}`;
  return `${found}init will record these files in ${manifestPath}:\n${lines.join('')}${leaving}`;
}

/**
 * What `init` will do with each template the manifest does not record yet, or
 * why it does nothing. It leaves out each form that the repository keeps a
 * Markdown template in place of, and needs no value for one.
 */
function planOf(options: InitOptions, context: Context): Plan {
  const read = readManifest(context.root);
  if (read.kind === 'invalid') {
    return { kind: 'failed', message: `${manifestPath} ${read.message}.` };
  }
  const manifest = read.kind === 'read' ? read.manifest : emptyManifest;
  const { stacks, templates } = templatesFor(
    templatePaths.filter((file) => manifest.files[file] === undefined),
    { given: options.stacks, recorded: manifest.stacks },
    context.root,
  );
  if (templates.length === 0) {
    return {
      kind: 'done',
      message: `${manifestPath} already records every template.`,
    };
  }
  const left = templates.flatMap(({ file }) => {
    const markdown = markdownInPlaceOf(file, context.root);
    return markdown === undefined ? [] : { file, markdown };
  });
  const taken = templates.filter(({ file }) =>
    left.every((form) => form.file !== file),
  );
  if (taken.length === 0) {
    return {
      kind: 'done',
      message: `${manifestPath} already records every template but the forms that init leaves out:\n${leftOutLines(left).join('\n')}`,
    };
  }
  const resolved = resolveValues(
    taken.flatMap(({ template }) => placeholderNames(template)),
    { ...manifest.values, ...options.values },
    context,
  );
  if (resolved.kind === 'missing') {
    return { kind: 'failed', message: missingValues(resolved.placeholders) };
  }
  const steps = taken.map(({ file, template }) =>
    stepFor(file, render(template, resolved.values), context.root),
  );
  return {
    kind: 'planned',
    left,
    manifest,
    stacks,
    steps,
    values: resolved.values,
  };
}

/** What to do with a template's file, given the text its template renders. */
function stepFor(file: string, text: string, root: string): Step {
  const target = path.join(root, file);
  if (!existsSync(target)) {
    return { file, kind: 'write', text };
  }
  if (isSeeded(file)) {
    return { file, kind: 'own', text };
  }
  const doesMatch = blobId(readFileSync(target, 'utf8')) === blobId(text);
  return { file, kind: doesMatch ? 'record' : 'keep', text };
}
