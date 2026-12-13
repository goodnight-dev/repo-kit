import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
The folder that holds the templates. The sources in `src/` and the build in
`dist/` both sit one level below the package's root, and so does this folder.
*/
const templatesDirectory = path.join(import.meta.dirname, '..', 'templates');

/**
The templates, each named by the path its copy is written to, from the
repository's root. A template lives at the same path under `templates/`.
*/
export const templatePaths: readonly string[] = [
  '.editorconfig',
  '.gitattributes',
  'CODE_OF_CONDUCT.md',
  'LICENSE',
];

/**
Whether a path names a template.
*/
export function isTemplatePath(file: string): boolean {
  return templatePaths.includes(file);
}

/**
The text of a template, as it is stored, with its placeholders.
*/
export function readTemplate(templatePath: string): string {
  return readFileSync(path.join(templatesDirectory, templatePath), 'utf8');
}
