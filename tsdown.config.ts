import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  // The package has no runtime dependencies, so nothing from node_modules may
  // end up in the bundle either.
  deps: { onlyBundle: [] },
  // The bin is a single file, dist/cli.mjs, with no declaration file: the
  // package exports no modules.
  dts: false,
  entry: ['src/cli.ts'],
  failOnWarn: true,
  platform: 'node',
  // publint checks package.json against the built package: that the bin it
  // names exists and is published, and that its fields are valid.
  publint: true,
  target: 'node24',
};

export default config;
