import type { Context } from './context.ts';
import { username } from './git.ts';
import { gitHubRepository, nameOf } from './github.ts';

/**
 * A value that differs between repositories, which a template leaves as a
 * placeholder: its name between braces, such as `{holder}`.
 */
export interface Placeholder {
  /** What the value is, for a message that asks for it. */
  readonly description: string;
  /**
   * Finds the value when neither a flag nor the manifest gives it, from the
   * repository or from the values given. A value that repo-kit cannot find for
   * itself has none.
   */
  readonly detect?: (context: Context, values: Values) => string | undefined;
  /** The flag that gives the value, with a word for its argument. */
  readonly flag: string;
  /**
   * The placeholder whose value this one's comes from when nothing gives it.
   * When that one has no value either, its flag gives both, so a message asks
   * for that flag alone.
   */
  readonly from?: string;
}

/**
 * A value for each placeholder a set of templates uses, or the placeholders
 * that nothing gives a value for, without one whose value comes from another of
 * them.
 */
export type Resolved =
  | { readonly kind: 'missing'; readonly placeholders: readonly Placeholder[] }
  | { readonly kind: 'resolved'; readonly values: Values };

/** The values a repository fills in, each by the name its placeholder uses. */
export type Values = Readonly<Record<string, string>>;

/** The placeholders, by name. A template uses no other names. */
export const placeholders: Readonly<Record<string, Placeholder | undefined>> = {
  // Nothing in a repository says who should review it, so the code owners
  // come only from a flag or from the manifest.
  codeowners: {
    description: 'the code owners',
    flag: '--codeowners <owners>',
  },
  // A git email address is often a personal one, and a code of conduct is
  // public, so the address for conduct reports comes only from a flag or from
  // the manifest.
  conduct: {
    description: 'the address for conduct reports',
    flag: '--conduct <email>',
  },
  holder: {
    description: 'the copyright holder',
    detect: (context) => username(context.root),
    flag: '--holder <name>',
  },
  // A README's title is the repository's name, which its name on GitHub gives
  // unless a flag or the manifest gives another, such as a project's own name.
  name: {
    description: "the repository's name",
    detect: nameOnGitHub,
    flag: '--name <text>',
    from: 'repository',
  },
  // Links to the repository's pages on GitHub need its owner and name, which
  // the origin remote gives when it is on GitHub.
  repository: {
    description: 'the repository on GitHub',
    detect: (context) => gitHubRepository(context.root),
    flag: '--repository <owner/name>',
  },
  year: {
    description: 'the year',
    detect: (context) => context.year,
    flag: '--year <year>',
  },
};

/**
 * Why repo-kit cannot go on without some values, with the flags that give them,
 * so that one run names them all.
 */
export function missingValues(missing: readonly Placeholder[]): string {
  const descriptions = new Intl.ListFormat('en', {
    type: 'disjunction',
  }).format(missing.map(({ description }) => description));
  const flags = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    missing.map(({ flag }) => flag),
  );
  return `nothing gives ${descriptions}. Pass ${flags}.`;
}

/**
 * The values for the placeholders named: each from the values given, such as
 * the flags over the recorded values, or else from what repo-kit can detect.
 * The result also keeps every value given.
 *
 * A placeholder without a value is left out of the missing ones when the
 * placeholder its value comes from is missing too, since that one's flag gives
 * both.
 */
export function resolveValues(
  names: readonly string[],
  given: Values,
  context: Context,
): Resolved {
  const values: Record<string, string> = { ...given };
  const missing: Placeholder[] = [];
  const unique = new Set(names);
  for (const name of unique) {
    const placeholder = placeholders[name];
    if (placeholder === undefined) {
      throw new Error(`No placeholder is named {${name}}.`);
    }
    const value = values[name] ?? placeholder.detect?.(context, values);
    if (value === undefined) {
      missing.push(placeholder);
    } else {
      values[name] = value;
    }
  }
  return missing.length > 0
    ? {
        kind: 'missing',
        placeholders: missing.filter(
          ({ from }) =>
            from === undefined ||
            missing.every((other) => other !== placeholders[from]),
        ),
      }
    : { kind: 'resolved', values };
}

/**
 * A placeholder in a template's text: a name in lowercase letters between
 * braces.
 */
const placeholderPattern = /\{(?<name>[a-z]+)\}/gv;

/**
 * The names of the placeholders in a template's text, each once, in the order
 * they first appear.
 */
export function placeholderNames(text: string): readonly string[] {
  const names = new Set<string>();
  for (const { groups } of text.matchAll(placeholderPattern)) {
    const name = groups?.['name'];
    if (name !== undefined) {
      names.add(name);
    }
  }
  return [...names];
}

/**
 * A template's text with each placeholder replaced by its value. A name with no
 * value is a mistake in the caller, which finds every value first.
 */
export function render(text: string, values: Values): string {
  return text.replaceAll(placeholderPattern, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`No value for the placeholder {${name}}.`);
    }
    return value;
  });
}

/**
 * The repository's name on GitHub: the part after the slash of the repository
 * given, or else of the one that the origin remote names.
 */
function nameOnGitHub(context: Context, values: Values): string | undefined {
  const repository = values['repository'] ?? gitHubRepository(context.root);
  return repository === undefined ? undefined : nameOf(repository);
}
