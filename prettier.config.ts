import type { Config } from 'prettier';

const config: Config = {
  overrides: [
    {
      // Markdown wraps at 70 columns, which reads well in a terminal and in a
      // side-by-side diff.
      files: '*.md',
      options: { printWidth: 70 },
    },
    {
      // GitHub shows every line break in a pull request description, so the
      // template keeps each paragraph and list item on one line.
      files: '.github/PULL_REQUEST_TEMPLATE.md',
      options: { proseWrap: 'never' },
    },
  ],
  printWidth: 80,
  proseWrap: 'always',
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
};

export default config;
