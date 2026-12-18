import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  // The package has no runtime dependencies, and from node_modules the bundle
  // may hold only the packages named here: packages of the package's own npm
  // scope that declare no dependencies (ADR 0012). The build fails if anything
  // else would be bundled, including a named package's own dependencies.
  deps: { onlyBundle: ['@goodnight-dev/predicate'] },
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
