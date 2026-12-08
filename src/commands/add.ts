import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from '../blob.ts';
import { type Context, exitCode } from '../context.ts';
import {
  type Copy,
  emptyManifest,
  manifestPath,
  readManifest,
  writeManifest,
} from '../manifest.ts';
import {
  type Placeholder,
  placeholderNames,
  placeholders,
  render,
  type Values,
} from '../placeholders.ts';
import { readTemplate } from '../templates.ts';

/**
What `add` is asked to do.
*/
export interface AddOptions {
  /**
  Replace a file even when it differs from its template.
  */
  readonly force: boolean;
  /**
  The templates to write, each by the path of its copy.
  */
  readonly paths: readonly string[];
  /**
  Values given as flags, which take the place of the recorded ones.
  */
  readonly values: Values;
}

/**
The repository's values for every placeholder the templates use, or the first
placeholder nothing gives a value for.
*/
type Resolved =
  | { readonly kind: 'missing'; readonly placeholder: Placeholder }
  | { readonly kind: 'resolved'; readonly values: Values };

/**
What `add` does with one file, decided before anything is written: write the
template, record a file that already matches it, or refuse.
*/
interface Step {
  readonly kind: 'record' | 'refuse' | 'write';
  readonly message: string;
}

/**
Writes each template named, and records it in the manifest. Nothing is written
when a file would be refused or a value is missing.
*/
export function add(options: AddOptions, context: Context): number {
  const read = readManifest(context.root);
  if (read.kind === 'invalid') {
    context.output.stderr(`repo-kit: ${manifestPath} ${read.message}.\n`);
    return exitCode.failure;
  }
  const manifest = read.kind === 'read' ? read.manifest : emptyManifest;
  const templates = options.paths.map((file) => ({
    file,
    template: readTemplate(file),
  }));
  const resolved = resolve(
    templates.flatMap(({ template }) => placeholderNames(template)),
    { ...manifest.values, ...options.values },
    context,
  );
  if (resolved.kind === 'missing') {
    const { description, flag } = resolved.placeholder;
    context.output.stderr(
      `repo-kit: nothing gives ${description}. Pass ${flag}.\n`,
    );
    return exitCode.failure;
  }
  const plans = templates.map(({ file, template }) => {
    const text = render(template, resolved.values);
    const step = decide(file, text, manifest.files[file], {
      ...context,
      force: options.force,
    });
    return { file, step, text };
  });
  const refused = plans.filter((plan) => plan.step.kind === 'refuse');
  if (refused.length > 0) {
    for (const plan of refused) {
      context.output.stderr(`${plan.step.message}\n`);
    }
    return exitCode.failure;
  }
  for (const plan of plans) {
    if (plan.step.kind === 'write') {
      const target = path.join(context.root, plan.file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, plan.text);
    }
    context.output.stdout(`${plan.step.message}\n`);
  }
  const copies = plans.map(
    ({ file, text }) => [file, { blob: blobId(text), template: file }] as const,
  );
  writeManifest(context.root, {
    files: { ...manifest.files, ...Object.fromEntries(copies) },
    stacks: manifest.stacks,
    values: resolved.values,
  });
  return exitCode.success;
}

/**
What to do with a file, given the text the template renders to. A file is
replaced only when it is missing, or when it is an unedited copy of an earlier
version of its template, unless `--force` says otherwise.
*/
function decide(
  file: string,
  text: string,
  recorded: Copy | undefined,
  context: Context & { readonly force: boolean },
): Step {
  const target = path.join(context.root, file);
  if (!existsSync(target)) {
    return { kind: 'write', message: `Wrote ${file}.` };
  }
  const current = blobId(readFileSync(target, 'utf8'));
  if (current === blobId(text)) {
    return {
      kind: 'record',
      message: `Recorded ${file}, which already matches its template.`,
    };
  }
  if (current === recorded?.blob) {
    return {
      kind: 'write',
      message: `Replaced ${file}, an unedited copy of an earlier version of its template.`,
    };
  }
  if (context.force) {
    return {
      kind: 'write',
      message: `Replaced ${file}, which differed from its template.`,
    };
  }
  const state =
    recorded === undefined
      ? 'already exists and differs from its template'
      : 'has been edited since repo-kit wrote it';
  return {
    kind: 'refuse',
    message: `repo-kit: ${file} ${state}. Pass --force to replace it.`,
  };
}

/**
Each value from the flags first, then from the manifest, then from what
repo-kit can detect.
*/
function resolve(
  names: readonly string[],
  given: Values,
  context: Context,
): Resolved {
  const values: Record<string, string> = { ...given };
  for (const name of names) {
    const placeholder = placeholders[name];
    if (placeholder === undefined) {
      throw new Error(`No placeholder is named {${name}}.`);
    }
    const value = values[name] ?? placeholder.detect(context);
    if (value === undefined) {
      return { kind: 'missing', placeholder };
    }
    values[name] = value;
  }
  return { kind: 'resolved', values };
}
