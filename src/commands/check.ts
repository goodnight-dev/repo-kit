import type { Context } from '../context.ts';
import { exitCode } from '../context.ts';
import { manifestPath, readManifest } from '../manifest.ts';
import { compareCopy, writeReports } from '../report.ts';

/**
 * Reports how each recorded copy compares with its template, and fails when any
 * copy is behind its template, missing, or different without a recorded reason.
 * A seeded copy is the repository's own, so it fails only when it is missing.
 */
export function check(context: Context): number {
  const read = readManifest(context.root);
  if (read.kind === 'missing') {
    context.output.stderr(
      `repo-kit: no manifest at ${manifestPath}. repo-kit init starts one, and repo-kit audit compares the repository with the templates without one.\n`,
    );
    return exitCode.failure;
  }
  if (read.kind === 'invalid') {
    context.output.stderr(`repo-kit: ${manifestPath} ${read.message}.\n`);
    return exitCode.failure;
  }
  const { manifest } = read;
  const reports = Object.entries(manifest.files).map(([file, copy]) =>
    compareCopy({ copy, file }, manifest, context.root),
  );
  if (reports.length === 0) {
    context.output.stdout(`${manifestPath} records no copies.\n`);
  }
  return writeReports(reports, context.output, (count) =>
    count === 1
      ? '1 copy is out of step with the templates.'
      : `${String(count)} copies are out of step with the templates.`,
  );
}
