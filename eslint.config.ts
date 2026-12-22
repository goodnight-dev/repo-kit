import eslintComments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import eslint from '@eslint/js';
import json from '@eslint/json';
import markdown from '@eslint/markdown';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import functional from 'eslint-plugin-functional';
import jsdoc from 'eslint-plugin-jsdoc';
import packageJson from 'eslint-plugin-package-json';
import perfectionist from 'eslint-plugin-perfectionist';
import { configs as pnpm } from 'eslint-plugin-pnpm';
import regexp from 'eslint-plugin-regexp';
import unicorn from 'eslint-plugin-unicorn';
import type { Config } from 'eslint/config';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import path from 'node:path';
import tseslint from 'typescript-eslint';

// camelCase by default and PascalCase for types. A module-level constant may
// also be PascalCase, or UPPER_CASE, the form of a named number, and object keys
// and type properties may also be UPPER_CASE or snake_case, as data formats name
// them. A parameter may start with an underscore when its position matters but
// its value does not. Names that need quotes, such as the rule names in this
// file, follow what they name.
const namingConvention = [
  { format: ['camelCase'], selector: 'default' },
  { format: ['PascalCase'], selector: 'typeLike' },
  { format: ['camelCase', 'PascalCase'], selector: 'import' },
  {
    format: ['camelCase'],
    leadingUnderscore: 'allow',
    selector: 'parameter',
  },
  {
    format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
    modifiers: ['const', 'global'],
    selector: 'variable',
  },
  {
    format: ['camelCase', 'UPPER_CASE', 'snake_case'],
    selector: ['objectLiteralProperty', 'typeProperty'],
  },
  {
    // An empty list skips the format check.
    format: [],
    modifiers: ['requiresQuotes'],
    selector: ['objectLiteralMethod', 'objectLiteralProperty', 'typeProperty'],
  },
];

const config: Config[] = defineConfig(
  // Anything git ignores, ESLint ignores too: dependencies, build output, and
  // the local working folders.
  includeIgnoreFile(path.resolve(import.meta.dirname, '.gitignore')),
  {
    // A disable comment or inline config that no longer does anything fails
    // the lint instead of lingering.
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
  },
  {
    extends: [
      eslint.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      unicorn.configs.all,
      perfectionist.configs['recommended-natural'],
      regexp.configs.all,
      eslintComments.recommended,
    ],
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // A rule may be broken at one site, a line or a function, never a whole
      // file, and the directive that breaks it says why after ` -- `.
      '@eslint-community/eslint-comments/no-use': [
        'error',
        {
          allow: [
            'eslint-disable',
            'eslint-disable-line',
            'eslint-disable-next-line',
            'eslint-enable',
          ],
        },
      ],
      '@eslint-community/eslint-comments/require-description': 'error',

      // typescript-eslint rules that the strict and stylistic presets leave
      // off, and stricter options for some that they turn on.
      '@typescript-eslint/class-methods-use-this': 'error',
      '@typescript-eslint/consistent-return': 'error',
      // Nothing is asserted to a type but with `as const`. An annotation,
      // `satisfies`, or a type guard proves a type instead, so a missing or
      // extra property is a type error.
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/default-param-last': 'error',
      // An exported function states its own types, even where the type of the
      // variable that holds it, a returned function, or `as const` would
      // supply them.
      '@typescript-eslint/explicit-module-boundary-types': [
        'error',
        {
          allowDirectConstAssertionInArrowFunctions: false,
          allowHigherOrderFunctions: false,
          allowTypedFunctionExpressions: false,
        },
      ],
      // A function takes at most three parameters. One that needs more takes
      // an options object, which names each argument where it is called.
      '@typescript-eslint/max-params': ['error', { max: 3 }],
      '@typescript-eslint/method-signature-style': 'error',
      '@typescript-eslint/naming-convention': ['error', ...namingConvention],
      // `String()` of a value typed `unknown` can print `[object Object]`.
      '@typescript-eslint/no-base-to-string': ['error', { checkUnknown: true }],
      // A thenable that is not a Promise is awaited or handled too. `void`
      // does not count as handling one, since it gives no reason: a promise
      // left to run takes an override that says why.
      '@typescript-eslint/no-floating-promises': [
        'error',
        { checkThenables: true, ignoreVoid: false },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/no-loop-func': 'error',
      // A number gets a name: a const, or the key of an object literal. Only
      // -1, 0, and 1 go without, since `.at(-1)` is the last element. Tests
      // too: a sample value is named for what it stands for.
      '@typescript-eslint/no-magic-numbers': [
        'error',
        { enforceConst: true, ignore: [-1, 0, 1] },
      ],
      // A name never hides another, one declared further down an outer scope
      // included, and a type never takes the name of a value in scope.
      '@typescript-eslint/no-shadow': [
        'error',
        { hoist: 'all', ignoreTypeValueShadow: false },
      ],
      // A boolean is never compared with true or false, a nullable one
      // included. strict-boolean-expressions keeps a nullable boolean out of
      // a condition, so there it takes a default: `flag ?? false`.
      '@typescript-eslint/no-unnecessary-boolean-literal-compare': [
        'error',
        {
          allowComparingNullableBooleansToFalse: false,
          allowComparingNullableBooleansToTrue: false,
        },
      ],
      // A type guard called on a value whose type already settles it is a
      // condition that never changes.
      '@typescript-eslint/no-unnecessary-condition': [
        'error',
        { checkTypePredicates: true },
      ],
      '@typescript-eslint/no-unnecessary-qualifier': 'error',
      // `as const` on a literal whose type is already that literal goes too.
      '@typescript-eslint/no-unnecessary-type-assertion': [
        'error',
        { checkLiteralConstAssertions: true },
      ],
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      // Every unused parameter fails, not only one after the last used one,
      // unless its name starts with an underscore, the naming convention's
      // mark for a parameter whose position matters. Such a name, once used,
      // fails too.
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          reportUsedIgnorePattern: true,
        },
      ],
      '@typescript-eslint/no-useless-empty-export': 'error',
      // Only an Error is thrown, never a value typed any or unknown, except a
      // caught value thrown again.
      '@typescript-eslint/only-throw-error': [
        'error',
        { allowThrowingAny: false, allowThrowingUnknown: false },
      ],
      // `??` replaces `||` in a condition too.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignoreConditionalTests: false },
      ],
      '@typescript-eslint/prefer-readonly': 'error',
      // Parameters are read-only, checked deeply. Types a library infers for a
      // callback's parameters are not ours to change.
      '@typescript-eslint/prefer-readonly-parameter-types': [
        'error',
        { ignoreInferredTypes: true },
      ],
      '@typescript-eslint/promise-function-async': 'error',
      // unicorn/require-array-sort-compare checks the same calls, on arrays of
      // every type.
      '@typescript-eslint/require-array-sort-compare': 'off',
      // A returned promise is awaited, so the function that returns it stays
      // in the stack trace of an error.
      '@typescript-eslint/return-await': ['error', 'always'],
      // Conditions are booleans: no truthiness of strings, numbers, or
      // nullable objects, where `0`, `''`, and `undefined` collapse together.
      '@typescript-eslint/strict-boolean-expressions': [
        'error',
        { allowNullableObject: false, allowNumber: false, allowString: false },
      ],
      '@typescript-eslint/strict-void-return': 'error',
      // A switch over a union handles every member explicitly, so adding a
      // member is a type error until each switch handles it.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        {
          allowDefaultCaseForExhaustiveSwitch: false,
          considerDefaultExhaustiveForUnions: false,
          requireDefaultForNonUnion: true,
        },
      ],
    },
  },
  {
    // Core rules that `eslint:recommended` leaves off.
    files: ['**/*.ts'],
    rules: {
      // A setter has a getter, in type declarations too.
      'accessor-pairs': ['error', { enforceForTSTypes: true }],
      // The callback of an array method returns what the method uses, and the
      // callback of forEach returns nothing.
      'array-callback-return': ['error', { checkForEach: true }],
      // A function with a cyclomatic complexity over 10 is split up. When
      // performance needs it whole, its override says so.
      complexity: ['error', { max: 10, variant: 'classic' }],
      'default-case-last': 'error',
      eqeqeq: ['error', 'always'],
      // A getter comes right before its setter, in type declarations too.
      'grouped-accessor-pairs': [
        'error',
        'getBeforeSet',
        { enforceForTSTypes: true },
      ],
      'guard-for-in': 'error',
      'max-classes-per-file': ['error', { max: 1 }],
      // Blocks nest at most 3 deep, and callbacks at most 4, counting those
      // passed to a constructor such as `new Promise`. The complexity limit
      // counts a function's branches, not how deeply they nest.
      'max-depth': ['error', { max: 3 }],
      'max-nested-callbacks': [
        'error',
        { checkConstructorCallCallbacks: true, max: 4 },
      ],
      'no-alert': 'error',
      'no-await-in-loop': 'error',
      'no-caller': 'error',
      'no-console': 'error',
      'no-constructor-return': 'error',
      // A module is imported in one statement and re-exported in one; a
      // type-only import of it may stand apart.
      'no-duplicate-imports': [
        'error',
        { allowSeparateTypeImports: true, includeExports: true },
      ],
      'no-else-return': ['error', { allowElseIf: false }],
      'no-eval': 'error',
      'no-extend-native': 'error',
      'no-extra-bind': 'error',
      'no-implicit-coercion': 'error',
      'no-iterator': 'error',
      'no-labels': 'error',
      'no-lone-blocks': 'error',
      'no-lonely-if': 'error',
      'no-multi-assign': 'error',
      'no-multi-str': 'error',
      'no-nested-ternary': 'error',
      'no-new': 'error',
      'no-new-wrappers': 'error',
      'no-object-constructor': 'error',
      'no-octal-escape': 'error',
      'no-param-reassign': ['error', { props: true }],
      'no-promise-executor-return': 'error',
      'no-proto': 'error',
      // A type import is a statement of its own, never a `type` among the
      // values in braces.
      'no-restricted-syntax': [
        'error',
        {
          message:
            'Import types in a statement of their own: import type { ... }.',
          selector:
            'ImportDeclaration[importKind!="type"] > ImportSpecifier[importKind="type"]',
        },
      ],
      'no-return-assign': ['error', 'always'],
      'no-script-url': 'error',
      'no-self-compare': 'error',
      'no-sequences': 'error',
      'no-template-curly-in-string': 'error',
      'no-undef-init': 'error',
      'no-unmodified-loop-condition': 'error',
      'no-unneeded-ternary': ['error', { defaultAssignment: false }],
      'no-unreachable-loop': 'error',
      'no-useless-call': 'error',
      'no-useless-computed-key': 'error',
      'no-useless-concat': 'error',
      'no-useless-rename': 'error',
      'no-useless-return': 'error',
      // It also rejects `TODO(#123)`, which expiring-todo-comments allows.
      'no-warning-comments': 'off',
      'object-shorthand': 'error',
      'operator-assignment': 'error',
      // A callback is an arrow function, even one that uses `this`.
      'prefer-arrow-callback': ['error', { allowUnboundThis: false }],
      'prefer-exponentiation-operator': 'error',
      'prefer-numeric-literals': 'error',
      'prefer-object-has-own': 'error',
      'prefer-object-spread': 'error',
      'prefer-regex-literals': ['error', { disallowRedundantWrapping: true }],
      'prefer-template': 'error',
      radix: 'error',
      // Every regular expression uses the `v` flag: Unicode code points and
      // the stricter syntax of ES2024.
      'require-unicode-regexp': ['error', { requireFlag: 'v' }],
      'symbol-description': 'error',
      'unicode-bom': 'error',
      yoda: 'error',
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      // Imports go from far to near, with a blank line between the groups:
      // packages, Node's own among them, then parent folders, then the same
      // folder. A type import sits right before the value import of its
      // module.
      'perfectionist/sort-imports': [
        'error',
        {
          fallbackSort: { type: 'type-import-first' },
          groups: [
            ['side-effect', 'side-effect-style'],
            ['builtin', 'external'],
            'internal',
            'parent',
            ['sibling', 'index'],
            'ts-equals-import',
            'unknown',
          ],
          order: 'asc',
          type: 'natural',
        },
      ],

      // regexp's `all` config ships these as warnings, all but the two with
      // options. Here they are errors, like every other rule.
      'regexp/confusing-quantifier': 'error',
      // An escape names its code point, `\u{A9}`, the form that
      // unicorn/prefer-unicode-code-point-escapes asks for. By default this
      // rule asks for `\xA9`, so a fix by either rule would fail the other.
      'regexp/hexadecimal-escape': ['error', 'never'],
      // Letters are in lowercase where the `i` flag ignores their case, and
      // an escape's in uppercase, as unicorn/escape-case asks. This rule also
      // reads a pattern that `new RegExp` takes as a string, which unicorn
      // reads as plain text.
      'regexp/letter-case': [
        'error',
        { hexadecimalEscape: 'uppercase', unicodeEscape: 'uppercase' },
      ],
      'regexp/no-empty-alternative': 'error',
      'regexp/no-lazy-ends': 'error',
      'regexp/no-potentially-useless-backreference': 'error',
      'regexp/no-useless-flag': 'error',
      'regexp/optimal-lookaround-quantifier': 'error',

      // A name keeps the capitals its owner gives it, such as GitHub or HTML,
      // and a name that means code goes in backticks. `git` stays as written,
      // since in these comments it means the command.
      'unicorn/comment-content': [
        'error',
        { replacements: { [String.raw`\bgit\b`]: false } },
      ],
      // Each kind of function takes one syntax: a declaration when it is named
      // or exported, an arrow function everywhere else. Without options the
      // rule checks nothing.
      'unicorn/consistent-function-style': [
        'error',
        {
          callbacks: 'arrow-function',
          default: 'arrow-function',
          defaultExport: 'declaration',
          namedExports: 'declaration',
          namedFunctions: 'declaration',
          objectProperties: 'arrow-function',
          reassignedVariables: 'arrow-function',
          typedVariables: 'arrow-function',
        },
      ],
      // A TODO or a FIXME names its issue, as `TODO(#123)`; without one, it
      // fails.
      'unicorn/expiring-todo-comments': [
        'error',
        { allowWarningComments: false, ignore: [String.raw`\(#\d+\)`] },
      ],
      // unicorn's `all` config swaps core logical-assignment-operators for
      // this rule, which wraps it and takes the same options. The core rule
      // stays off, or each violation is reported twice. With these options,
      // `if` statements that a logical assignment could replace are reported
      // too.
      'unicorn/logical-assignment-operators': [
        'error',
        'always',
        { enforceForIfStatements: true },
      ],
      // Numbers of four digits or more are grouped by thousands: 1_000. The
      // digits of a hexadecimal number go in fours, so a code point keeps the
      // digits of its U+ form: 0xd800, 0x10_ffff.
      'unicorn/numeric-separators-style': [
        'error',
        {
          hexadecimal: { groupLength: 4 },
          number: { groupLength: 3, minimumDigits: 4 },
        },
      ],
      // A doc comment with one line of text takes one line, as TSDoc writes
      // it: /** The help text. */
      'unicorn/single-line-block-comment-style': ['error', 'single-line'],
      // A `try` block holds what can fail and little else: a complexity of 3
      // leaves room for two branches.
      'unicorn/try-complexity': ['error', { max: 3 }],
    },
  },
  {
    // The `all` configs of regexp and unicorn turn on each of their rules for
    // JavaScript, so a rule that an update adds comes on with it. These stay
    // off.
    files: ['**/*.ts'],
    rules: {
      // The core rule above asks for the `v` flag wherever these ask for a
      // flag, so they would report each violation again.
      'regexp/require-unicode-regexp': 'off',
      'regexp/require-unicode-sets-regexp': 'off',

      // It asks for a `return` once an expression takes more than one line.
      // Prettier decides that, so a longer name could switch a function from
      // one form to the other.
      'unicorn/consistent-arrow-return-style': 'off',
      // It orders a class's members otherwise than perfectionist/sort-classes,
      // so a class that mixes static, private, and public members could not
      // pass both.
      'unicorn/consistent-class-member-order': 'off',
      // It holds every identifier to one pattern. The naming convention above
      // has a format for each kind of name.
      'unicorn/id-match': 'off',
      // Doc comments are in TSDoc's form, which puts ` * ` at the start of
      // each line, and this rule removes it.
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      // It rejects names that start with `new`, and `newText` says what it
      // holds.
      'unicorn/no-keyword-prefix': 'off',
      // Prettier leaves the text of a comment alone, so comments are wrapped
      // by hand.
      'unicorn/no-manually-wrapped-comments': 'off',
      // `new Date().getFullYear()` reads well without a variable for the date.
      'unicorn/no-unreadable-new-expression': 'off',
      // Node 24 has Error.isError(), but TypeScript's ES2025 library, the one
      // tsconfig.json names, does not declare it.
      'unicorn/prefer-error-is-error': 'off',
      // Node 24, the oldest release the package supports, has none of what
      // these ask for.
      'unicorn/prefer-iterator-concat': 'off',
      'unicorn/prefer-temporal': 'off',
      'unicorn/prefer-uint8array-base64': 'off',
      'unicorn/prefer-uint8array-hex': 'off',
    },
  },
  {
    // Doc comments take TSDoc's form, with ` * ` before each line. A tag is
    // one that JSDoc, TSDoc, or TypeDoc defines, unless a type makes it
    // redundant, as with `@type`. TSDoc's `@typeParam` stays as written,
    // where the plugin would ask for `@template`.
    files: ['**/*.ts'],
    plugins: { jsdoc },
    rules: {
      'jsdoc/check-tag-names': ['error', { typed: true }],
      'jsdoc/require-asterisk-prefix': 'error',
    },
    settings: {
      jsdoc: {
        mode: 'typescript',
        tagNamePreference: { template: 'typeParam' },
      },
    },
  },
  {
    // Every type a module declares is read-only all the way down, so a
    // function cannot change what it was given, even deep inside an object.
    files: ['**/*.ts'],
    plugins: { functional },
    rules: {
      'functional/type-declaration-immutability': [
        'error',
        {
          rules: [
            {
              comparator: 'AtLeast',
              identifiers: '.+',
              immutability: 'ReadonlyDeep',
            },
          ],
        },
      ],
    },
  },
  {
    // Every rule of Vitest's plugin that is not deprecated, at error, read from
    // the plugin itself, so a rule that an update adds comes on with it. Its
    // `all` config sets its rules to warnings, turns five of them off, and
    // leaves two out. The block after this one turns off the rules that do not
    // fit, each with its reason, and gives the rest their options.
    files: ['**/*.test.ts'],
    plugins: { vitest },
    rules: Object.fromEntries(
      Object.entries(vitest.rules)
        .filter(([, rule]) => (rule.meta?.deprecated ?? false) === false)
        .map(([name]) => [`vitest/${name}`, 'error']),
    ),
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      // One test function everywhere: `it`, inside a `describe` or not.
      'vitest/consistent-test-it': [
        'error',
        { fn: 'it', withinDescribe: 'it' },
      ],
      // A test has to assert something. TypeScript checks the tests, so
      // expectTypeOf() asserts too.
      'vitest/expect-expect': [
        'error',
        { assertFunctionNames: ['assert', 'expect', 'expectTypeOf'] },
      ],
      // It caps the `expect` calls in one test at five, where a test that runs
      // a command checks its exit code, its output, and the files it leaves,
      // each with a call of its own.
      'vitest/max-expects': 'off',
      // The commit hook fails on a `.only` instead of deleting it.
      'vitest/no-focused-tests': ['error', { fixable: false }],
      // Every test imports `describe`, `it`, `expect`, and `vi` from `vitest`,
      // as `prefer-importing-vitest-globals` asks; this asks the opposite.
      'vitest/no-importing-vitest-globals': 'off',
      // Each bans the matchers or `vi` methods it is given, and none is banned.
      'vitest/no-restricted-matchers': 'off',
      'vitest/no-restricted-vi-methods': 'off',
      // It runs the other padding rules at once, and they come back on after
      // eslint-config-prettier, below, so it would report each of their
      // findings again.
      'vitest/padding-around-all': 'off',
      // It asks for `toHaveBeenCalledOnce()`, where `prefer-called-times` asks
      // for `toHaveBeenCalledTimes(1)`, which takes the same form for any
      // count. `prefer-called-times` stays on.
      'vitest/prefer-called-once': 'off',
      // It asks for `describe(blobId, …)` in place of `describe('blobId', …)`,
      // which reads the same.
      'vitest/prefer-describe-function-title': 'off',
      // It asks each test to say how many assertions it makes, where the
      // Vitest config's `expect.requireAssertions` fails any test that makes
      // none.
      'vitest/prefer-expect-assertions': 'off',
      // They ask for `toBeFalsy()` and `toBeTruthy()`, where
      // `prefer-strict-boolean-matchers` asks for `toBe(false)` and
      // `toBe(true)`, which also fail on a value that is only falsy or truthy.
      'vitest/prefer-to-be-falsy': 'off',
      'vitest/prefer-to-be-truthy': 'off',
      // It asks each test for a timeout of its own, where Vitest's default
      // timeout covers them all.
      'vitest/require-test-timeout': 'off',
    },
  },
  {
    extends: [json.configs.recommended, unicorn.configs['recommended-json']],
    files: ['**/*.json'],
    // package.json gets its own rules below.
    ignores: ['**/package.json'],
    language: 'json/json',
  },
  {
    // tsconfig.json allows comments.
    files: ['**/tsconfig.json'],
    language: 'json/jsonc',
  },
  packageJson.configs.recommended,
  packageJson.configs.stylistic,
  {
    files: ['**/package.json'],
    rules: {
      // The published package has no runtime dependencies: everything it
      // needs comes with Node.
      'package-json/restrict-top-level-properties': [
        'error',
        {
          ban: [
            'bundleDependencies',
            'bundledDependencies',
            'dependencies',
            'optionalDependencies',
            'peerDependencies',
          ],
        },
      ],
    },
  },
  // Every dependency comes from the pnpm catalog, and the catalog has no
  // unused or duplicate entries.
  pnpm.json,
  pnpm.yaml,
  {
    files: ['pnpm-workspace.yaml'],
    rules: {
      // The supply-chain settings keep their values. Loosening one fails the
      // lint, so it takes a change here too, where review sees it.
      'pnpm/yaml-enforce-settings': [
        'error',
        {
          autofix: false,
          settings: {
            blockExoticSubdeps: true,
            minimumReleaseAge: 4_320,
            minimumReleaseAgeExclude: ['@goodnight-dev/*'],
            minimumReleaseAgeIgnoreMissingTime: false,
            minimumReleaseAgeStrict: true,
            skills: { dirs: [] },
            strictDepBuilds: true,
            trustPolicy: 'no-downgrade',
          },
        },
      ],
    },
  },
  {
    extends: [
      markdown.configs.recommended,
      unicorn.configs['recommended-markdown'],
    ],
    files: ['**/*.md'],
    language: 'markdown/gfm',
    rules: {
      // GitHub renders the Markdown without raw HTML, and each table row has
      // the cells of its header.
      'markdown/no-html': 'error',
      'markdown/table-column-count': 'error',
      // GitHub looks for its community files by these uppercase names.
      'unicorn/filename-case': [
        'error',
        {
          case: 'kebabCase',
          ignore: [
            /^(?:CHANGELOG|CODE_OF_CONDUCT|CONTRIBUTING|PULL_REQUEST_TEMPLATE|README|SECURITY)\.md$/v,
          ],
        },
      ],
    },
  },
  {
    // A changeset opens with YAML front matter that names the version bump.
    files: ['.changeset/*.md'],
    languageOptions: { frontmatter: 'yaml' },
  },
  {
    // Formatting belongs to Prettier, so turn off every rule it covers.
    extends: [prettier],
    files: ['**/*.ts'],
    rules: {
      // eslint-config-prettier turns `curly` off, but its `all` form never
      // conflicts with Prettier: braces on every block keep a one-line `if`
      // from growing a second statement outside its body.
      curly: ['error', 'all'],
      // eslint-config-prettier turns this off too, since by default it also
      // indents templates that Prettier formats, such as `html` ones. With the
      // options that its README gives, it leaves those to Prettier.
      'unicorn/template-indent': [
        'error',
        {
          comments: ['indent'],
          functions: ['dedent', 'stripIndent'],
          selectors: [],
          tags: ['dedent', 'outdent', 'sql', 'styled'],
        },
      ],
    },
  },
  {
    // eslint-config-prettier turns off every Vitest padding rule too. These ask
    // only for a blank line between two statements, which Prettier keeps, and
    // never for one at the start or end of a block, which Prettier removes, so
    // the two cannot disagree.
    files: ['**/*.test.ts'],
    rules: {
      'vitest/padding-around-after-all-blocks': 'error',
      'vitest/padding-around-after-each-blocks': 'error',
      'vitest/padding-around-before-all-blocks': 'error',
      'vitest/padding-around-before-each-blocks': 'error',
      'vitest/padding-around-describe-blocks': 'error',
      'vitest/padding-around-expect-groups': 'error',
      'vitest/padding-around-test-blocks': 'error',
    },
  },
);

export default config;
