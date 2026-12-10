import type { ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = {
  test: {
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
