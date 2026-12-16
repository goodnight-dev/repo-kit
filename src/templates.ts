import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
How a copy relates to its template once repo-kit writes it (ADR 0002). A
synced copy follows its template, and `check` compares the two. A seeded copy
is the repository's own once written, so `check` only looks for it.
*/
export type Kind = 'seeded' | 'synced';

/**
A template, named by the path its copy is written to, from the repository's
root. The template lives at the same path under `templates/`.
*/
export interface Template {
  readonly file: string;
  readonly kind: Kind;
}

/**
The folder that holds the templates. The sources in `src/` and the build in
`dist/` both sit one level below the package's root, and so does this folder.
*/
const templatesDirectory = path.join(import.meta.dirname, '..', 'templates');

/**
The templates, each with its kind.
*/
export const templates: readonly Template[] = [
  { file: '.editorconfig', kind: 'synced' },
  { file: '.gitattributes', kind: 'synced' },
  { file: '.github/CODEOWNERS', kind: 'synced' },
  { file: '.github/ISSUE_TEMPLATE/bug_report.yml', kind: 'synced' },
  { file: '.github/ISSUE_TEMPLATE/config.yml', kind: 'synced' },
  { file: '.github/ISSUE_TEMPLATE/feature_request.yml', kind: 'synced' },
  { file: '.github/ISSUE_TEMPLATE/task.yml', kind: 'synced' },
  { file: '.github/PULL_REQUEST_TEMPLATE.md', kind: 'seeded' },
  { file: '.github/dependabot.yml', kind: 'synced' },
  { file: 'CODE_OF_CONDUCT.md', kind: 'synced' },
  { file: 'CONTRIBUTING.md', kind: 'seeded' },
  { file: 'LICENSE', kind: 'synced' },
  { file: 'README.md', kind: 'seeded' },
  { file: 'SECURITY.md', kind: 'seeded' },
];

/**
The path of each template's copy.
*/
export const templatePaths: readonly string[] = templates.map(
  ({ file }) => file,
);

/**
Whether a template is seeded: written once, and then the repository's own.
*/
export function isSeeded(templatePath: string): boolean {
  return templates.some(
    ({ file, kind }) => file === templatePath && kind === 'seeded',
  );
}

/**
Whether a path names a template.
*/
export function isTemplatePath(file: string): boolean {
  return templatePaths.includes(file);
}

/**
The text of a template, as it is stored, with its placeholders, and with the
parts for every stack between their markers.
*/
export function readTemplate(templatePath: string): string {
  return readFileSync(path.join(templatesDirectory, templatePath), 'utf8');
}
