import { isRecord } from '@goodnight-dev/predicate';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { readJson } from './json.ts';

/**
 * The stacks a repository can record, sorted by name. A template's parts each
 * name the stacks they are for, and the repository's stacks select them (ADR
 * 0011).
 */
export const stackNames = [
  'docker',
  'go',
  'node',
  'perl',
  'python',
  'react',
  'typescript',
] as const;

/**
 * The stacks that `add` and `init` render the templates with, and whether they
 * found them at the repository's root, which they then say.
 */
export interface ResolvedStacks {
  readonly isFound: boolean;
  readonly stacks: readonly Stack[];
}

/** A stack, by its name. */
export type Stack = (typeof stackNames)[number];

/**
 * Where the stacks can come from: a flag, the manifest, or, when a template
 * that is written has parts, what the repository's root shows.
 */
export interface StackSources {
  readonly given: readonly Stack[] | undefined;
  readonly hasParts: boolean;
  readonly recorded: readonly Stack[];
}

/**
 * The file at a repository's root that shows each stack. React shows in a
 * package.json instead, among its dependencies.
 */
const stackFiles: Readonly<Record<Exclude<Stack, 'react'>, string>> = {
  docker: 'Dockerfile',
  go: 'go.mod',
  node: 'package.json',
  perl: 'cpanfile',
  python: 'pyproject.toml',
  typescript: 'tsconfig.json',
};

/** The fields of a package.json that list dependencies. */
const dependencyFields = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
] as const;

const conjunction = new Intl.ListFormat('en', { type: 'conjunction' });

/**
 * The stacks that the files at a repository's root show. Only the root counts:
 * a repository whose code sits in folders below it names its stacks with a
 * flag.
 */
export function detectStacks(root: string): readonly Stack[] {
  return stackNames.filter((stack) =>
    stack === 'react'
      ? hasReactDependency(root)
      : existsSync(path.join(root, stackFiles[stack])),
  );
}

/**
 * The stacks found at a repository's root, in words: "the stacks node and
 * typescript at the repository's root".
 */
export function foundAtRoot(stacks: readonly Stack[]): string {
  if (stacks.length === 0) {
    return "no stacks at the repository's root";
  }
  const noun = stacks.length === 1 ? 'the stack' : 'the stacks';
  return `${noun} ${conjunction.format(stacks)} at the repository's root`;
}

/** Whether a name is the name of a stack. */
export function isStack(name: string): name is Stack {
  return stackNames.some((stack) => stack === name);
}

/**
 * The stacks that `add` and `init` render the templates with: those given, then
 * those recorded, and then, when a template they write has parts, those found
 * at the repository's root. An empty list records none, since every manifest
 * written before the stacks existed holds one (ADR 0011).
 */
export function resolveStacks(
  { given, hasParts, recorded }: StackSources,
  root: string,
): ResolvedStacks {
  if (given !== undefined) {
    return { isFound: false, stacks: given };
  }
  if (!hasParts || recorded.length > 0) {
    return { isFound: false, stacks: recorded };
  }
  return { isFound: true, stacks: detectStacks(root) };
}

/** Stacks in the order of their names, each once. */
export function sortedStacks(stacks: readonly Stack[]): readonly Stack[] {
  return stackNames.filter((stack) => stacks.includes(stack));
}

/**
 * Whether the package.json at a repository's root names React among its
 * dependencies. One that is missing, or is not valid JSON, names nothing.
 */
function hasReactDependency(root: string): boolean {
  const packageJson = readJson(path.join(root, 'package.json'));
  return dependencyFields.some((field) => {
    const dependencies = isRecord(packageJson) ? packageJson[field] : undefined;
    return isRecord(dependencies) && Object.hasOwn(dependencies, 'react');
  });
}
