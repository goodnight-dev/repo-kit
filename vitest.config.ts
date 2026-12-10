import type { ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = {
  test: {
    // With --coverage, the run fails when the tests cover less of the
    // package's code than the thresholds. cli.ts only connects run() to the
    // process, and its tests run it as a child process, which coverage cannot
    // see; testing.ts holds the tests' helpers.
    coverage: {
      exclude: ['src/cli.ts', 'src/testing.ts'],
      include: ['src/**'],
      provider: 'v8',
      // Only the files that miss something are listed.
      reporter: [['text', { skipFull: true }]],
      // What the tests covered when the gate started, rounded down to a whole
      // percent. Raise them as the tests cover more; never lower them.
      thresholds: { branches: 96, functions: 100, lines: 99, statements: 99 },
    },
    // A test that makes no assertion fails.
    expect: { requireAssertions: true },
    // Tests sit beside the code they test. Naming the folder keeps Vitest out
    // of the local working folders, which can hold copies of the repository.
    include: ['src/**/*.test.ts'],
    // With mockReset, restoreMocks, unstubEnvs, and unstubGlobals, nothing a
    // test sets up outlives it. Before each test, every mock forgets its calls
    // and gets its original implementation back, every spied-on method is put
    // back, and every stubbed environment variable and global gets its value
    // back.
    mockReset: true,
    restoreMocks: true,
    // Files, and the tests in each file, run in a random order, so a test that
    // passes only after another one fails sooner or later. The run prints its
    // seed, and `--sequence.seed=<seed>` repeats its order.
    sequence: { shuffle: { files: true, tests: true } },
    // A test fails when it writes to console.error or console.warn, or when
    // Node emits a warning while it runs.
    setupFiles: ['./vitest.setup.ts'],
    unstubEnvs: true,
    unstubGlobals: true,
  },
};

export default config;
