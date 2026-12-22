import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from '../blob.ts';
import type { Context } from '../context.ts';
import { exitCode } from '../context.ts';
import type { Copy } from '../manifest.ts';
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
import type { Stack } from '../stacks.ts';
import { foundAtRoot } from '../stacks.ts';
import { templatesFor } from '../templates.ts';

/** What `add` is asked to do. */
export interface AddOptions {
  /** Replace a file even when it differs from its template. */
  readonly force: boolean;
  /** The templates to write, each by the path of its copy. */
  readonly paths: readonly string[];
  /** The stacks given as a flag, which take the place of the recorded ones. */
  readonly stacks: readonly Stack[] | undefined;
  /** Values given as flags, which take the place of the recorded ones. */
  readonly values: Values;
}

/**
 * What `add` does with one file, decided before anything is written: write the
 * template, record a file that already matches it, or refuse.
 */
interface Rendered {
  readonly file: string;
  /** The copy the manifest records at the file's path, if any. */
  readonly recorded: Copy | undefined;
  /** The text the file's template renders to. */
  readonly text: string;
}

interface Step {
  readonly kind: 'record' | 'refuse' | 'write';
  readonly message: string;
}

/**
 * Writes each template named, with the parts for the repository's stacks, and
 * records it and the stacks in the manifest. Nothing is written when a file
 * would be refused or a value is missing.
 */
export function add(options: AddOptions, context: Context): number {
  const read = readManifest(context.root);
  if (read.kind === 'invalid') {
    context.output.stderr(`repo-kit: ${manifestPath} ${read.message}.\n`);
    return exitCode.failure;
  }
  const manifest = read.kind === 'read' ? read.manifest : emptyManifest;
  const { stacks, templates } = templatesFor(
    options.paths,
    { given: options.stacks, recorded: manifest.stacks },
    context.root,
  );
  const resolved = resolveValues(
    templates.flatMap(({ template }) => placeholderNames(template)),
    { ...manifest.values, ...options.values },
    context,
  );
  if (resolved.kind === 'missing') {
    context.output.stderr(
      `repo-kit: ${missingValues(resolved.placeholders)}\n`,
    );
    return exitCode.failure;
  }
  const plans = templates.map(({ file, template }) => {
    const text = render(template, resolved.values);
    const step = decide(
      { file, recorded: manifest.files[file], text },
      { ...context, force: options.force },
    );
    return { file, step, text };
  });
  const refused = plans.filter((plan) => plan.step.kind === 'refuse');
  if (refused.length > 0) {
    for (const plan of refused) {
      context.output.stderr(`${plan.step.message}\n`);
    }
    return exitCode.failure;
  }
  if (stacks.isFound) {
    context.output.stdout(`Found ${foundAtRoot(stacks.stacks)}.\n`);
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
    stacks: stacks.stacks,
    values: resolved.values,
  });
  return exitCode.success;
}

/**
 * What to do with a file, given the text the template renders to. A file is
 * replaced only when it is missing, or when it is an unedited copy of an
 * earlier version of its template, unless `--force` says otherwise.
 */
function decide(
  { file, recorded, text }: Rendered,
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
  // A recorded copy that differs may be an edited one or a file that init
  // kept, and the manifest cannot tell them apart (ADR 0010).
  const state =
    recorded === undefined
      ? 'already exists and differs from its template'
      : 'differs from its template and from the text repo-kit recorded for it';
  return {
    kind: 'refuse',
    message: `repo-kit: ${file} ${state}. Pass --force to replace it.`,
  };
}
