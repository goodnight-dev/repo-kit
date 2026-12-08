import type { ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = {
  test: {
    // A test that makes no assertion fails.
    expect: { requireAssertions: true },
    // Tests sit beside the code they test. Naming the folder keeps Vitest out
    // of the local working folders, which can hold copies of the repository.
    include: ['src/**/*.test.ts'],
  },
};

export default config;
