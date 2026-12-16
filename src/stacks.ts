/**
The stacks a repository can record, sorted by name. A template's parts each
name the stacks they are for, and the repository's stacks select them (ADR
0011).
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
A stack, by its name.
*/
export type Stack = (typeof stackNames)[number];

/**
Whether a name is the name of a stack.
*/
export function isStack(name: string): name is Stack {
  return stackNames.some((stack) => stack === name);
}

/**
Stacks in the order of their names, each once.
*/
export function sortedStacks(stacks: readonly Stack[]): readonly Stack[] {
  return stackNames.filter((stack) => stacks.includes(stack));
}
