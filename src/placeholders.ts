import type { Context } from './context.ts';

import { username } from './git.ts';

/**
A value that differs between repositories, which a template leaves as a
placeholder: its name between braces, such as `{holder}`.
*/
export interface Placeholder {
  /**
  What the value is, for a message that asks for it.
  */
  readonly description: string;
  /**
  Finds the value when neither a flag nor the manifest gives it.
  */
  readonly detect: (context: Context) => string | undefined;
  /**
  The flag that gives the value, with a word for its argument.
  */
  readonly flag: string;
}

/**
The values a repository fills in, each by the name its placeholder uses.
*/
export type Values = Readonly<Record<string, string>>;

/**
The placeholders, by name. A template uses no other names.
*/
export const placeholders: Readonly<Record<string, Placeholder | undefined>> = {
  holder: {
    description: 'the copyright holder',
    detect: (context) => username(context.root),
    flag: '--holder <name>',
  },
  year: {
    description: 'the year',
    detect: (context) => context.year,
    flag: '--year <year>',
  },
};

/**
A placeholder in a template's text: a name in lowercase letters between
braces.
*/
const placeholder = /\{([a-z]+)\}/gv;

/**
The names of the placeholders in a template's text, each once, in the order
they first appear.
*/
export function placeholderNames(text: string): readonly string[] {
  const names = new Set<string>();
  for (const [, name] of text.matchAll(placeholder)) {
    if (name !== undefined) {
      names.add(name);
    }
  }
  return [...names];
}

/**
A template's text with each placeholder replaced by its value. A name with no
value is a mistake in the caller, which finds every value first.
*/
export function render(text: string, values: Values): string {
  return text.replaceAll(placeholder, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`No value for the placeholder {${name}}.`);
    }
    return value;
  });
}
