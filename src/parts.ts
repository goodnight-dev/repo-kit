import type { Stack } from './stacks.ts';
import { isStack } from './stacks.ts';

/**
 * A line that marks where a part of a template begins or ends: an opening
 * marker, with the stacks the part is for, or a closing one.
 */
type Marker =
  | { readonly kind: 'closing' }
  | { readonly kind: 'opening'; readonly stacks: readonly Stack[] };

/**
 * Where the selection stands after a marker: whether it is inside a part, and
 * whether the lines that follow are kept.
 */
interface State {
  readonly isInPart: boolean;
  readonly isKept: boolean;
}

/**
 * A line that opens a part: a comment that names the stacks the part is for,
 * such as `# repo-kit stacks: node, typescript, react`.
 */
const opening = /^\s*# repo-kit stacks: (?<stacks>.+)$/v;

/** A line that closes a part. */
const closing = /^\s*# repo-kit end$/v;

/** Whether a template has parts, so the repository's stacks decide its text. */
export function hasParts(text: string): boolean {
  return text.split('\n').some((line) => opening.test(line));
}

/**
 * A template's text for a repository's stacks (ADR 0011): its base, and each
 * part for any of those stacks, without the markers. A part left out takes the
 * blank line right before it, so the lines around it keep one blank line
 * between them. A template whose markers are wrong is a mistake in repo-kit,
 * which the tests find.
 */
export function selectParts(text: string, stacks: readonly Stack[]): string {
  const lines = text.split('\n');
  const selected: string[] = [];
  let state: State = { isInPart: false, isKept: true };
  for (const [index, line] of lines.entries()) {
    const marker = markerOf(line);
    if (marker === undefined) {
      if (state.isKept) {
        selected.push(line);
      }
    } else {
      state = stateAfter(marker, state, stacks);
      if (!state.isKept && lines[index - 1] === '') {
        selected.pop();
      }
    }
  }
  if (state.isInPart) {
    throw new Error('A part of the template has no "# repo-kit end".');
  }
  return selected.join('\n');
}

/** The marker a line holds, if it holds one. */
function markerOf(line: string): Marker | undefined {
  if (closing.test(line)) {
    return { kind: 'closing' };
  }
  const names = opening.exec(line)?.groups?.['stacks']?.split(', ');
  if (names === undefined) {
    return undefined;
  }
  const unknown = names.find((name) => !isStack(name));
  if (unknown !== undefined) {
    throw new Error(`A part of the template names "${unknown}", no stack.`);
  }
  return { kind: 'opening', stacks: names.filter((name) => isStack(name)) };
}

/**
 * Where the selection stands after a marker: a closing marker ends the part it
 * is in, and an opening one starts a part, which is kept when the repository
 * has any stack it names.
 */
function stateAfter(
  marker: Marker,
  state: State,
  stacks: readonly Stack[],
): State {
  if (marker.kind === 'closing') {
    if (!state.isInPart) {
      throw new Error('A "# repo-kit end" in the template closes no part.');
    }
    return { isInPart: false, isKept: true };
  }
  if (state.isInPart) {
    throw new Error('A part of the template opens inside another part.');
  }
  return {
    isInPart: true,
    isKept: marker.stacks.some((stack) => stacks.includes(stack)),
  };
}
