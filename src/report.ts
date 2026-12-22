import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { blobId } from './blob.ts';
import type { Output } from './context.ts';
import { exitCode } from './context.ts';
import type { Copy, Manifest } from './manifest.ts';
import { selectParts } from './parts.ts';
import { placeholderNames, render } from './placeholders.ts';
import { isSeeded, isTemplatePath, readTemplate } from './templates.ts';

/** A copy that the manifest records, by the path it is written to. */
export interface RecordedCopy {
  readonly copy: Copy;
  /** The copy's path from the repository's root. */
  readonly file: string;
}

/** How one file compares with its template. */
export interface Report {
  /**
   * Whether the file falls short: it does unless it matches its template,
   * differs from it for a recorded reason, or is a seeded file that is there.
   */
  readonly failing: boolean;
  /** The file's path from the repository's root. */
  readonly file: string;
  /** The comparison, in words. */
  readonly text: string;
}

/**
 * Compares a recorded copy with its template, with the parts for the recorded
 * stacks and rendered with the recorded values. A copy that matches neither its
 * template nor the text repo-kit wrote has been edited. A seeded copy is only
 * looked for, since its text is the repository's own.
 */
export function compareCopy(
  { copy, file }: RecordedCopy,
  { stacks, values }: Manifest,
  root: string,
): Report {
  if (!isTemplatePath(copy.template)) {
    return {
      failing: true,
      file,
      text: `written from ${copy.template}, which is not a template in this release of repo-kit`,
    };
  }
  if (isSeeded(copy.template)) {
    return lookFor(file, root);
  }
  const template = selectParts(readTemplate(copy.template), stacks);
  const unfilled = placeholderNames(template).find(
    (name) => values[name] === undefined,
  );
  if (unfilled !== undefined) {
    return {
      failing: true,
      file,
      text: `its template needs a value for {${unfilled}}, and the manifest has none`,
    };
  }
  const target = path.join(root, file);
  if (!existsSync(target)) {
    return { failing: true, file, text: 'missing' };
  }
  const current = blobId(readFileSync(target, 'utf8'));
  if (current === blobId(render(template, values))) {
    return { failing: false, file, text: 'current' };
  }
  if (current === copy.blob) {
    return {
      failing: true,
      file,
      text: `behind its template, and unedited: repo-kit add ${file} updates it`,
    };
  }
  return copy.reason === undefined
    ? {
        failing: true,
        file,
        text: 'different from its template, with no reason recorded',
      }
    : {
        failing: false,
        file,
        text: `different from its template, for a recorded reason: ${copy.reason}`,
      };
}

/**
 * Looks for a seeded file, which is the repository's own whatever its text, so
 * it falls short only when it is missing.
 */
export function lookFor(file: string, root: string): Report {
  return existsSync(path.join(root, file))
    ? {
        failing: false,
        file,
        text: "seeded, so its text is the repository's own",
      }
    : { failing: true, file, text: 'missing' };
}

/**
 * Names the Markdown template that a repository keeps in place of a form, by
 * its file name, since it sits in the form's folder.
 */
export function markdownInPlace(markdown: string): string {
  return `with ${path.posix.basename(markdown)}, a Markdown template, in its place`;
}

/**
 * Writes each report, sorted by path, and returns the exit code: success when
 * no file falls short, or else failure, after a line on standard error that
 * counts the files, in the words that `shortfall` gives for the count.
 */
export function writeReports(
  reports: readonly Report[],
  output: Output,
  shortfall: (count: number) => string,
): number {
  const sorted = reports.toSorted((left, right) =>
    left.file.localeCompare(right.file, 'en'),
  );
  for (const { file, text } of sorted) {
    output.stdout(`${file}: ${text}\n`);
  }
  const count = sorted.filter((report) => report.failing).length;
  if (count === 0) {
    return exitCode.success;
  }
  output.stderr(`repo-kit: ${shortfall(count)}\n`);
  return exitCode.failure;
}
