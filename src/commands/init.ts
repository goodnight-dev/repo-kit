import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Terminal } from '../terminal.ts';

import { blobId } from '../blob.ts';
import { type Context, exitCode } from '../context.ts';
import {
  emptyManifest,
  type Manifest,
  manifestPath,
  readManifest,
  writeManifest,
} from '../manifest.ts';
import { selectParts } from '../parts.ts';
import {
  missingValues,
  placeholderNames,
  render,
  resolveValues,
  type Values,
} from '../placeholders.ts';
import { isSeeded, readTemplate, templatePaths } from '../templates.ts';

/**
What `init` is asked to do.
*/
export interface InitOptions {
  /**
  Values given as flags, which take the place of the recorded ones.
  */
  readonly values: Values;
  /**
  Go ahead without asking first.
  */
  readonly yes: boolean;
}

/**
What `init` found to do, before it does any of it.
*/
type Plan =
  | { readonly kind: 'done'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string }
  | {
      readonly kind: 'planned';
      readonly manifest: Manifest;
      readonly steps: readonly Step[];
      readonly values: Values;
    };

/**
What `init` does with one template's file: write it where it is missing,
record it where it matches the template, or keep it as it is where it differs.
A seeded file the repository has is its own, whatever its text, so `init`
records it as it is. Each is recorded with the template's text (ADR 0010).
*/
interface Step {
  readonly file: string;
  readonly kind: 'keep' | 'own' | 'record' | 'write';
  /**
  The template's text, rendered with the repository's values.
  */
  readonly text: string;
}

/**
The question `init` asks before it writes.
*/
const question = 'Go ahead? [y/N] ';

/**
What `init` did with each file, in words.
*/
const outcomes: Readonly<Record<Step['kind'], (file: string) => string>> = {
  keep: (file) => `Kept ${file}, which differs from its template.`,
  own: (file) =>
    `Recorded ${file} as the repository's own, since it is seeded.`,
  record: (file) => `Recorded ${file}, which already matches its template.`,
  write: (file) => `Wrote ${file}.`,
};

/**
Each step as `init` lists it before it asks.
*/
const intents: Readonly<Record<Step['kind'], string>> = {
  keep: 'differs from its template, so init keeps it as it is',
  own: "seeded, so init records it as the repository's own",
  record: 'already matches its template',
  write: 'missing, so init writes it from its template',
};

/**
Writes each template whose file is missing, keeps each file the repository
already has, and records them all in the manifest. A copy the manifest already
records stays as it is. Unless `--yes` says to go ahead, it lists what it will
do and asks first, and without a terminal to ask at, it writes nothing.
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
    context.output.stdout(listing(plan.steps));
    if (!isYes(await terminal.ask(question))) {
      context.output.stdout('Wrote nothing.\n');
      return exitCode.success;
    }
  }
  carryOut(plan, context);
  return exitCode.success;
}

/**
Writes the missing files, records every file, and says what happened to each.
*/
function carryOut(
  plan: Extract<Plan, { readonly kind: 'planned' }>,
  context: Context,
): void {
  for (const { file, kind, text } of plan.steps) {
    if (kind === 'write') {
      const target = path.join(context.root, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, text);
    }
    context.output.stdout(`${outcomes[kind](file)}\n`);
  }
  const copies = plan.steps.map(
    ({ file, text }) => [file, { blob: blobId(text), template: file }] as const,
  );
  writeManifest(context.root, {
    files: { ...plan.manifest.files, ...Object.fromEntries(copies) },
    stacks: plan.manifest.stacks,
    values: plan.values,
  });
  if (plan.steps.some(({ kind }) => kind === 'keep')) {
    context.output.stdout(
      'repo-kit check reports each kept file as different from its template.\n',
    );
  }
}

/**
Whether an answer agrees: y or yes, in any case.
*/
function isYes(answer: string): boolean {
  return /^\s*y(?:es)?\s*$/iv.test(answer);
}

/**
What `init` will do with each file, which it lists before it asks.
*/
function listing(steps: readonly Step[]): string {
  const lines = steps.map(({ file, kind }) => `  ${file}: ${intents[kind]}\n`);
  return `init will record these files in ${manifestPath}:\n${lines.join('')}`;
}

/**
What `init` will do with each template the manifest does not record yet, or
why it does nothing.
*/
function planOf(options: InitOptions, context: Context): Plan {
  const read = readManifest(context.root);
  if (read.kind === 'invalid') {
    return { kind: 'failed', message: `${manifestPath} ${read.message}.` };
  }
  const manifest = read.kind === 'read' ? read.manifest : emptyManifest;
  const templates = templatePaths
    .filter((file) => manifest.files[file] === undefined)
    .map((file) => ({
      file,
      template: selectParts(readTemplate(file), manifest.stacks),
    }));
  if (templates.length === 0) {
    return {
      kind: 'done',
      message: `${manifestPath} already records every template.`,
    };
  }
  const resolved = resolveValues(
    templates.flatMap(({ template }) => placeholderNames(template)),
    { ...manifest.values, ...options.values },
    context,
  );
  if (resolved.kind === 'missing') {
    return { kind: 'failed', message: missingValues(resolved.placeholders) };
  }
  const steps = templates.map(({ file, template }) =>
    stepFor(file, render(template, resolved.values), context.root),
  );
  return { kind: 'planned', manifest, steps, values: resolved.values };
}

/**
What to do with a template's file, given the text the template renders to.
*/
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
