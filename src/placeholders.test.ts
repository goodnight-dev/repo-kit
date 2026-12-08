import { describe, expect, it } from 'vitest';

import { placeholderNames, render } from './placeholders.ts';

// eslint-disable-next-line no-template-curly-in-string -- A GitHub Actions expression, which no placeholder may match.
const actionsExpression = '${{ github.ref }}';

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
