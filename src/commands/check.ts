import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from '../blob.ts';
import type { Context } from '../context.ts';
import { exitCode } from '../context.ts';
import type { Copy, Manifest } from '../manifest.ts';
import { manifestPath, readManifest } from '../manifest.ts';
import { selectParts } from '../parts.ts';
import { placeholderNames, render } from '../placeholders.ts';
import { isSeeded, isTemplatePath, readTemplate } from '../templates.ts';

/** How one copy compares with its template. */
interface Report {
  /**
   * Whether the copy fails the check: it does unless it matches its template,
   * or differs from it for a recorded reason.
   */
  readonly failing: boolean;
  /** The comparison, in words. */
  readonly text: string;
}

/**
 * Reports how each recorded copy compares with its template, and fails when any
 * copy is behind its template, missing, or different without a recorded reason.
 * A seeded copy is the repository's own, so it fails only when it is missing.
 */
export function check(context: Context): number {
  const read = readManifest(context.root);
  if (read.kind === 'missing') {
    context.output.stderr(
      `repo-kit: no manifest at ${manifestPath}. repo-kit init starts one.\n`,
    );
    return exitCode.failure;
  }
  if (read.kind === 'invalid') {
    context.output.stderr(`repo-kit: ${manifestPath} ${read.message}.\n`);
    return exitCode.failure;
  }
  const reports = Object.entries(read.manifest.files)
    .toSorted(([left], [right]) => left.localeCompare(right, 'en'))
    .map(([file, copy]) => ({
      file,
      ...compare(file, copy, read.manifest, context.root),
    }));
  if (reports.length === 0) {
    context.output.stdout(`${manifestPath} records no copies.\n`);
  }
  for (const report of reports) {
    context.output.stdout(`${report.file}: ${report.text}\n`);
  }
  const outOfStep = reports.filter((report) => report.failing).length;
  if (outOfStep === 0) {
    return exitCode.success;
  }
  const copies =
    outOfStep === 1 ? '1 copy is' : `${String(outOfStep)} copies are`;
  context.output.stderr(
    `repo-kit: ${copies} out of step with the templates.\n`,
  );
  return exitCode.failure;
}

/**
 * Compares a copy with its template, with the parts for the recorded stacks and
 * rendered with the recorded values. A copy that matches neither its template
 * nor the text repo-kit wrote has been edited. A seeded copy is only looked
 * for, since its text is the repository's own.
 */
function compare(
  file: string,
  copy: Copy,
  { stacks, values }: Manifest,
  root: string,
): Report {
  if (!isTemplatePath(copy.template)) {
    return {
      failing: true,
      text: `written from ${copy.template}, which is not a template in this release of repo-kit`,
    };
  }
  const target = path.join(root, file);
  if (isSeeded(copy.template)) {
    return existsSync(target)
      ? { failing: false, text: "seeded, so its text is the repository's own" }
      : { failing: true, text: 'missing' };
  }
  const template = selectParts(readTemplate(copy.template), stacks);
  const unfilled = placeholderNames(template).find(
    (name) => values[name] === undefined,
  );
  if (unfilled !== undefined) {
    return {
      failing: true,
      text: `its template needs a value for {${unfilled}}, and the manifest has none`,
    };
  }
  if (!existsSync(target)) {
    return { failing: true, text: 'missing' };
  }
  const current = blobId(readFileSync(target, 'utf8'));
  if (current === blobId(render(template, values))) {
    return { failing: false, text: 'current' };
  }
  if (current === copy.blob) {
    return {
      failing: true,
      text: `behind its template, and unedited: repo-kit add ${file} updates it`,
    };
  }
  if (copy.reason !== undefined) {
    return {
      failing: false,
      text: `different from its template, for a recorded reason: ${copy.reason}`,
    };
  }
  return {
    failing: true,
    text: 'different from its template, with no reason recorded',
  };
}
