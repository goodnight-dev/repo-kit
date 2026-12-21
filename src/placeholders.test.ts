import { describe, expect, it, vi } from 'vitest';

import type { Context } from './context.ts';
import type { Placeholder } from './placeholders.ts';
import {
  missingValues,
  placeholderNames,
  placeholders,
  render,
  resolveValues,
} from './placeholders.ts';
import { temporaryRepository, testYear } from './testing.ts';

// eslint-disable-next-line no-template-curly-in-string -- A GitHub Actions expression, which no placeholder may match.
const actionsExpression = '${{ github.ref }}';

/**
 * Where the values are resolved, with the tests' year. No test here resolves
 * the copyright holder, which would ask git for user.name.
 */
const context: Context = {
  output: {
    stderr: vi.fn<(text: string) => void>(),
    stdout: vi.fn<(text: string) => void>(),
  },
  root: import.meta.dirname,
  year: testYear,
};

/** A placeholder by its name, which the test knows is one. */
function placeholderNamed(name: string): Placeholder {
  const found = placeholders[name];
  if (found === undefined) {
    throw new Error(`No placeholder is named {${name}}.`);
  }
  return found;
}

describe('placeholderNames', () => {
  it('lists each name once, in the order it first appears', () => {
    expect(
      placeholderNames('Copyright (c) {year} {holder}, since {year}'),
    ).toStrictEqual(['year', 'holder']);
  });

  it('leaves out braces around anything but lowercase letters', () => {
    expect(
      placeholderNames('{ year } {Holder} {holder-name} {}'),
    ).toStrictEqual([]);
    expect(placeholderNames(actionsExpression)).toStrictEqual([]);
  });
});

describe('resolveValues', () => {
  it('takes the values given, and detects the rest', () => {
    expect(
      resolveValues(['year', 'codeowners'], { codeowners: '@ada' }, context),
    ).toStrictEqual({
      kind: 'resolved',
      values: { codeowners: '@ada', year: testYear },
    });
  });

  it('lists every placeholder without a value, each once, in order', () => {
    expect(
      resolveValues(
        ['conduct', 'year', 'codeowners', 'conduct'],
        { year: '1952' },
        context,
      ),
    ).toStrictEqual({
      kind: 'missing',
      placeholders: [
        placeholderNamed('conduct'),
        placeholderNamed('codeowners'),
      ],
    });
  });

  it("takes the repository's name from the repository given", () => {
    expect(
      resolveValues(['name'], { repository: 'ada/engine' }, context),
    ).toStrictEqual({
      kind: 'resolved',
      values: { name: 'engine', repository: 'ada/engine' },
    });
  });

  it('asks for the repository alone when nothing gives it or the name', () => {
    expect(
      resolveValues(
        ['name', 'repository'],
        {},
        { ...context, root: temporaryRepository() },
      ),
    ).toStrictEqual({
      kind: 'missing',
      placeholders: [placeholderNamed('repository')],
    });
  });

  it("asks for the repository's name when only the name is named", () => {
    expect(
      resolveValues(['name'], {}, { ...context, root: temporaryRepository() }),
    ).toStrictEqual({
      kind: 'missing',
      placeholders: [placeholderNamed('name')],
    });
  });

  it('throws for a name that no placeholder has', () => {
    expect(() => resolveValues(['owner'], {}, context)).toThrow(
      'No placeholder is named {owner}.',
    );
  });
});

describe('missingValues', () => {
  it.each([
    [
      ['codeowners'],
      'nothing gives the code owners. Pass --codeowners <owners>.',
    ],
    [
      ['codeowners', 'conduct'],
      'nothing gives the code owners or the address for conduct reports. Pass --codeowners <owners> and --conduct <email>.',
    ],
    [
      ['codeowners', 'conduct', 'holder'],
      'nothing gives the code owners, the address for conduct reports, or the copyright holder. Pass --codeowners <owners>, --conduct <email>, and --holder <name>.',
    ],
  ])('names each value of %j and its flag', (names, message) => {
    expect(missingValues(names.map((name) => placeholderNamed(name)))).toBe(
      message,
    );
  });
});

describe('render', () => {
  it('replaces each placeholder with its value', () => {
    expect(
      render('Copyright (c) {year} {holder}\n', {
        holder: 'Ada Lovelace',
        year: '2026',
      }),
    ).toBe('Copyright (c) 2026 Ada Lovelace\n');
  });

  it('leaves text without placeholders as it is', () => {
    expect(render(actionsExpression, {})).toBe(actionsExpression);
  });

  it('throws for a placeholder without a value', () => {
    expect(() => render('{holder}', { year: '2026' })).toThrow(
      'No value for the placeholder {holder}.',
    );
  });
});
