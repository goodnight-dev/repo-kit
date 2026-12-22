import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from '../blob.ts';
import type { Context } from '../context.ts';
import { exitCode } from '../context.ts';
import { emptyManifest, manifestPath, readManifest } from '../manifest.ts';
import type { Values } from '../placeholders.ts';
import {
  missingValues,
  placeholderNames,
  render,
  resolveValues,
} from '../placeholders.ts';
import type { Report } from '../report.ts';
import {
  compareCopy,
  lookFor,
  markdownInPlace,
  writeReports,
} from '../report.ts';
import type { Stack } from '../stacks.ts';
import { foundAtRoot } from '../stacks.ts';
import type { TemplatesFor } from '../templates.ts';
import {
  isSeeded,
  markdownInPlaceOf,
  templatePaths,
  templatesFor,
} from '../templates.ts';

/** What `audit` is asked to compare with. */
export interface AuditOptions {
  /** The stacks given as a flag, which take the place of the recorded ones. */
  readonly stacks: readonly Stack[] | undefined;
  /** Values given as flags, which take the place of the recorded ones. */
  readonly values: Values;
}

/** A template that the manifest does not record, with the parts it keeps. */
type Unrecorded = TemplatesFor['templates'][number];

/**
 * Reports how the repository compares with every template in this release, and
 * writes nothing (ADR 0013). A copy that the manifest records gets the line
 * that `check` gives it. Any other template's file gets the line that `check`
 * would give it once `init` had recorded the file as it stands, with the values
 * and stacks that `init` would take, and a synced file whose template needs a
 * value that nothing gives is not compared.
 */
export function audit(options: AuditOptions, context: Context): number {
  const read = readManifest(context.root);
  if (read.kind === 'invalid') {
    context.output.stderr(`repo-kit: ${manifestPath} ${read.message}.\n`);
    return exitCode.failure;
  }
  const manifest = read.kind === 'read' ? read.manifest : emptyManifest;
  const { stacks, templates } = templatesFor(
    templatePaths.filter((file) => manifest.files[file] === undefined),
    { given: options.stacks, recorded: manifest.stacks },
    context.root,
  );
  if (stacks.isFound) {
    context.output.stdout(
      `audit found ${foundAtRoot(stacks.stacks)}. Pass --stacks to name them instead.\n`,
    );
  }
  const given = { ...manifest.values, ...options.values };
  const reports = [
    ...Object.entries(manifest.files).map(([file, copy]) =>
      compareCopy({ copy, file }, manifest, context.root),
    ),
    ...templates.map((unrecorded) => compareFile(unrecorded, given, context)),
  ];
  return writeReports(reports, context.output, (count) =>
    count === 1
      ? '1 file falls short of the templates.'
      : `${String(count)} files fall short of the templates.`,
  );
}

/**
 * Compares a file with its template as `init` would record it: a missing file
 * is missing, and a synced file that differs from its template is different,
 * with no reason recorded. A missing form's line names the Markdown template
 * that the repository keeps in its place, if it has one. A seeded file is only
 * looked for. A synced file is not compared when its template needs a value
 * that nothing gives, and its line names the flag that gives it.
 */
function compareFile(
  { file, template }: Unrecorded,
  given: Values,
  context: Context,
): Report {
  if (isSeeded(file)) {
    return lookFor(file, context.root);
  }
  const target = path.join(context.root, file);
  if (!existsSync(target)) {
    const markdown = markdownInPlaceOf(file, context.root);
    return {
      failing: true,
      file,
      text:
        markdown === undefined
          ? 'missing'
          : `missing, ${markdownInPlace(markdown)}`,
    };
  }
  const resolved = resolveValues(placeholderNames(template), given, context);
  if (resolved.kind === 'missing') {
    return {
      failing: true,
      file,
      text: `not compared: ${missingValues(resolved.placeholders)}`,
    };
  }
  return blobId(readFileSync(target, 'utf8')) ===
    blobId(render(template, resolved.values))
    ? { failing: false, file, text: 'current' }
    : {
        failing: true,
        file,
        text: 'different from its template, with no reason recorded',
      };
}
