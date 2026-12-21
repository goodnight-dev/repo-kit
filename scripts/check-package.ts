import { execFileSync } from 'node:child_process';

/**
 * The files the published package holds: the bin that tsdown builds, the
 * templates it writes, and the files npm always includes. A packed file outside
 * this list fails the check, and so does a file missing from the package.
 */
const publishedFiles = [
  'LICENSE',
  'README.md',
  'dist/cli.mjs',
  'package.json',
  'templates/.editorconfig',
  'templates/.gitattributes',
  'templates/.github/CODEOWNERS',
  'templates/.github/ISSUE_TEMPLATE/bug_report.yml',
  'templates/.github/ISSUE_TEMPLATE/config.yml',
  'templates/.github/ISSUE_TEMPLATE/feature_request.yml',
  'templates/.github/ISSUE_TEMPLATE/task.yml',
  'templates/.github/PULL_REQUEST_TEMPLATE.md',
  'templates/.github/dependabot.yml',
  'templates/CODE_OF_CONDUCT.md',
  'templates/CONTRIBUTING.md',
  'templates/LICENSE',
  'templates/README.md',
  'templates/SECURITY.md',
];

/** The part of the result of `pnpm pack --json` that the check reads. */
interface PackResult {
  readonly files: readonly { readonly path: string }[];
}

function isPackResult(value: unknown): value is PackResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'files' in value &&
    Array.isArray(value.files) &&
    value.files.every(
      (file: unknown) =>
        typeof file === 'object' &&
        file !== null &&
        'path' in file &&
        typeof file.path === 'string',
    )
  );
}

function list(heading: string, files: readonly string[]): string {
  return `${heading}\n${files.map((file) => `  ${file}\n`).join('')}`;
}

// pnpm lists the files it would pack without writing the tarball. Lifecycle
// scripts are skipped, so the output is the JSON alone and nothing is built:
// `pnpm check` builds the bin before this check runs.
const output = execFileSync(
  'pnpm',
  ['pack', '--dry-run', '--ignore-scripts', '--json'],
  { encoding: 'utf8' },
);
const result: unknown = JSON.parse(output);
if (!isPackResult(result)) {
  throw new TypeError('pnpm pack --json printed an unexpected result.');
}

const packed = result.files
  .map((file) => file.path)
  .toSorted((left, right) => left.localeCompare(right, 'en'));
const unexpected = packed.filter((file) => !publishedFiles.includes(file));
const missing = publishedFiles.filter((file) => !packed.includes(file));

if (unexpected.length === 0 && missing.length === 0) {
  process.stdout.write(list('The package holds the published files:', packed));
} else {
  if (unexpected.length > 0) {
    process.stderr.write(list('Packed, but not a published file:', unexpected));
  }
  if (missing.length > 0) {
    process.stderr.write(list('A published file, but not packed:', missing));
  }
  process.exitCode = 1;
}
