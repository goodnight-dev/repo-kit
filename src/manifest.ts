import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Values } from './placeholders.ts';

import { isStack, sortedStacks, type Stack } from './stacks.ts';

/**
Where the manifest lives, from the repository's root.
*/
export const manifestPath = '.repo-kit/manifest.json';

/**
The version of the manifest's format. A change that an earlier release could
not read raises it.
*/
const formatVersion = 1;

/**
What the manifest records about one copy.
*/
export interface Copy {
  /**
  The git blob id of the text repo-kit wrote.
  */
  readonly blob: string;
  /**
  Why the repository's copy differs from its template on purpose.
  */
  readonly reason?: string;
  /**
  The template the copy came from: its path under `templates/`.
  */
  readonly template: string;
}

/**
What repo-kit records in a repository: the values and the stacks it renders
the templates with, and each copy it wrote.
*/
export interface Manifest {
  /**
  The copies, by their path from the repository's root.
  */
  readonly files: Readonly<Record<string, Copy>>;
  /**
  The repository's stacks, which select the parts of a template that apply.
  */
  readonly stacks: readonly Stack[];
  /**
  The values the templates are rendered with.
  */
  readonly values: Values;
}

/**
A manifest read from its text, or what is wrong with the text.
*/
export type Parsed =
  | { readonly kind: 'invalid'; readonly message: string }
  | { readonly kind: 'read'; readonly manifest: Manifest };

/**
A repository's manifest, read from disk.
*/
export type Read = Parsed | { readonly kind: 'missing' };

type JsonObject = Readonly<Record<string, unknown>>;

/**
A git blob id: 40 hexadecimal digits in lowercase.
*/
const blobPattern = /^[\da-f]{40}$/v;

const indent = '  ';

/**
How deep each object of the manifest sits: the manifest itself, its sections,
and each copy's entry inside `files`.
*/
const nesting = { copy: 2, manifest: 0, section: 1 } as const;

/**
A manifest that records nothing yet.
*/
export const emptyManifest: Manifest = { files: {}, stacks: [], values: {} };

/**
The text of a manifest, in the layout Prettier prints JSON in, so a
repository's formatter leaves it as written: two spaces of indent, objects
expanded, the stacks on one line, and a final newline. Values, stacks, and
copies are sorted by name and path, and each stack is listed once.
*/
export function formatManifest(manifest: Manifest): string {
  const values = Object.entries(manifest.values)
    .toSorted(byKey)
    .map(([name, value]) => [name, JSON.stringify(value)] as const);
  const files = Object.entries(manifest.files)
    .toSorted(byKey)
    .map(([file, copy]) => [file, printCopy(copy)] as const);
  const stacks = sortedStacks(manifest.stacks).map((stack) =>
    JSON.stringify(stack),
  );
  const text = printObject(
    [
      ['version', formatVersion.toString()],
      ['values', printObject(values, nesting.section)],
      ['stacks', `[${stacks.join(', ')}]`],
      ['files', printObject(files, nesting.section)],
    ],
    nesting.manifest,
  );
  return `${text}\n`;
}

/**
A manifest from its text. The text is JSON in any layout, with the keys that
`formatManifest` writes.
*/
export function parseManifest(text: string): Parsed {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof SyntaxError ? `: ${error.message}` : '';
    return { kind: 'invalid', message: `is not valid JSON${reason}` };
  }
  if (!isObject(value)) {
    return { kind: 'invalid', message: 'is not a JSON object' };
  }
  const key = unknownKey(value, ['files', 'stacks', 'values', 'version']);
  const problem =
    key === undefined
      ? versionProblem(value['version'])
      : `has an unknown key, "${key}"`;
  if (problem !== undefined) {
    return { kind: 'invalid', message: problem };
  }
  const { values } = value;
  if (!isStringRecord(values)) {
    return { kind: 'invalid', message: 'needs "values", an object of strings' };
  }
  const stacks = parseStacks(value['stacks']);
  if (typeof stacks === 'string') {
    return { kind: 'invalid', message: stacks };
  }
  const files = parseFiles(value['files']);
  return typeof files === 'string'
    ? { kind: 'invalid', message: files }
    : { kind: 'read', manifest: { files, stacks, values } };
}

/**
The repository's manifest, if it has one.
*/
export function readManifest(root: string): Read {
  const file = path.join(root, manifestPath);
  return existsSync(file)
    ? parseManifest(readFileSync(file, 'utf8'))
    : { kind: 'missing' };
}

/**
Writes the repository's manifest, and the folder that holds it.
*/
export function writeManifest(root: string, manifest: Manifest): void {
  const file = path.join(root, manifestPath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, formatManifest(manifest));
}

function byKey(
  [left]: readonly [string, unknown],
  [right]: readonly [string, unknown],
): number {
  return left.localeCompare(right, 'en');
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function isStringRecord(value: unknown): value is Values {
  return (
    isObject(value) &&
    Object.values(value).every((item) => typeof item === 'string')
  );
}

/**
One copy's entry, or what is wrong with it.
*/
function parseCopy(file: string, value: unknown): Copy | string {
  if (!isObject(value)) {
    return `records "${file}" as something other than an object`;
  }
  const key = unknownKey(value, ['blob', 'reason', 'template']);
  if (key !== undefined) {
    return `has an unknown key, "${key}", in the entry for "${file}"`;
  }
  const { blob, reason, template } = value;
  if (typeof template !== 'string') {
    return `has no template for "${file}"`;
  }
  if (typeof blob !== 'string' || !blobPattern.test(blob)) {
    return `has no git blob id for "${file}"`;
  }
  if (reason === undefined) {
    return { blob, template };
  }
  if (typeof reason !== 'string' || reason.trim() === '') {
    return `has an empty reason for "${file}"`;
  }
  return { blob, reason, template };
}

/**
The copies, by path, or what is wrong with them.
*/
function parseFiles(value: unknown): Readonly<Record<string, Copy>> | string {
  if (!isObject(value)) {
    return 'needs "files", an object';
  }
  const files: Record<string, Copy> = {};
  for (const [file, entry] of Object.entries(value)) {
    const copy = parseCopy(file, entry);
    if (typeof copy === 'string') {
      return copy;
    }
    files[file] = copy;
  }
  return files;
}

/**
The stacks, or what is wrong with them.
*/
function parseStacks(value: unknown): readonly Stack[] | string {
  if (!isStringArray(value)) {
    return 'needs "stacks", a list of strings';
  }
  const unknown = value.find((name) => !isStack(name));
  return unknown === undefined
    ? value.filter((name) => isStack(name))
    : `lists an unknown stack, "${unknown}"`;
}

function printCopy(copy: Copy): string {
  const entries: (readonly [string, string])[] = [
    ['template', JSON.stringify(copy.template)],
    ['blob', JSON.stringify(copy.blob)],
  ];
  if (copy.reason !== undefined) {
    entries.push(['reason', JSON.stringify(copy.reason)]);
  }
  return printObject(entries, nesting.copy);
}

/**
An object, with its keys and its values already printed, in the layout
Prettier prints: each key on a line of its own, and `{}` when it is empty.
*/
function printObject(
  entries: readonly (readonly [string, string])[],
  depth: number,
): string {
  if (entries.length === 0) {
    return '{}';
  }
  const inner = indent.repeat(depth + 1);
  const lines = entries.map(
    ([key, value]) => `${inner}${JSON.stringify(key)}: ${value}`,
  );
  return `{\n${lines.join(',\n')}\n${indent.repeat(depth)}}`;
}

/**
The first key of an object that is not one of the keys it may hold, so that a
misspelled key fails instead of being ignored.
*/
function unknownKey(
  value: JsonObject,
  keys: readonly string[],
): string | undefined {
  return Object.keys(value).find((key) => !keys.includes(key));
}

/**
What is wrong with the version of the format, if anything.
*/
function versionProblem(version: unknown): string | undefined {
  if (version === formatVersion) {
    return undefined;
  }
  if (typeof version === 'number' && version > formatVersion) {
    return `is in format version ${version.toString()}, from a newer release of repo-kit`;
  }
  return `needs "version": ${formatVersion.toString()}`;
}
