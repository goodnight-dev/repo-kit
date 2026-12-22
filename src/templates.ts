import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { hasParts, selectParts } from './parts.ts';
import type { ResolvedStacks, StackSources } from './stacks.ts';
import { resolveStacks } from './stacks.ts';

/**
 * A template, named by the path its copy is written to, from the repository's
 * root. The template lives at the same path under `templates/`.
 */
export interface Template {
  readonly file: string;
  readonly kind: Kind;
}

/**
 * Templates read for a repository: each with the parts for its stacks, and the
 * stacks that selected them.
 */
export interface TemplatesFor {
  readonly stacks: ResolvedStacks;
  readonly templates: readonly {
    readonly file: string;
    readonly template: string;
  }[];
}

/**
 * How a copy relates to its template once repo-kit writes it (ADR 0002). A
 * synced copy follows its template, and `check` compares the two. A seeded copy
 * is the repository's own once written, so `check` only looks for it.
 */
type Kind = 'seeded' | 'synced';

/**
 * The folder that holds the templates. The sources in `src/` and the build in
 * `dist/` both sit one level below the package's root, and so does this folder.
 */
const templatesDirectory = path.join(import.meta.dirname, '..', 'templates');

/** The templates, each with its kind. */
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

/** The path of each template's copy. */
export const templatePaths: readonly string[] = templates.map(
  ({ file }) => file,
);

/** The folder of the issue forms, where GitHub also reads Markdown templates. */
const issueTemplateFolder = '.github/ISSUE_TEMPLATE';

/** The template chooser's config, which sits with the forms but is none. */
const chooserConfig = `${issueTemplateFolder}/config.yml`;

/** Whether a template is seeded: written once, then the repository's own. */
export function isSeeded(templatePath: string): boolean {
  return templates.some(
    ({ file, kind }) => file === templatePath && kind === 'seeded',
  );
}

/** Whether a path names a template. */
export function isTemplatePath(file: string): boolean {
  return templatePaths.includes(file);
}

/**
 * The Markdown issue template that a repository keeps in place of a form, by
 * its path, if the form's file is missing and the form's folder has a Markdown
 * template of the same name, such as `bug_report.md` for `bug_report.yml`.
 * GitHub lists both kinds in its template chooser, so the form beside it would
 * list the same template twice.
 */
export function markdownInPlaceOf(
  templatePath: string,
  root: string,
): string | undefined {
  const { dir: folder, ext: extension, name } = path.posix.parse(templatePath);
  if (
    folder !== issueTemplateFolder ||
    extension !== '.yml' ||
    templatePath === chooserConfig
  ) {
    return undefined;
  }
  const markdown = `${folder}/${name}.md`;
  return !existsSync(path.join(root, templatePath)) &&
    existsSync(path.join(root, markdown))
    ? markdown
    : undefined;
}

/**
 * The text of a template, as it is stored, with its placeholders, and with the
 * parts for every stack between their markers.
 */
export function readTemplate(templatePath: string): string {
  return readFileSync(path.join(templatesDirectory, templatePath), 'utf8');
}

/**
 * The templates for a repository's copies, by their paths, each with the parts
 * for the repository's stacks: those given, else those recorded, else, when a
 * template has parts, those found at the repository's root (ADR 0011).
 */
export function templatesFor(
  paths: readonly string[],
  sources: Omit<StackSources, 'hasParts'>,
  root: string,
): TemplatesFor {
  const stored = paths.map((file) => ({ file, template: readTemplate(file) }));
  const stacks = resolveStacks(
    { ...sources, hasParts: stored.some(({ template }) => hasParts(template)) },
    root,
  );
  return {
    stacks,
    templates: stored.map(({ file, template }) => ({
      file,
      template: selectParts(template, stacks.stacks),
    })),
  };
}
