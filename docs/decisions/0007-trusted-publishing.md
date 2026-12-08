# 0007. Publish only from CI, through npm trusted publishing

- Status: accepted
- Date: 2026-12-08

## Context

repo-kit runs with `npx` in other repositories, started by people, by
coding agents, and by CI, so a malicious release would run wherever
repo-kit runs. [ADR 0005](0005-changesets-for-versions.md) makes a
release a version pull request that a maintainer merges; the merged
version then has to reach npm.

A long-lived npm token in the repository's secrets can publish any
version from anywhere it leaks to. npm's trusted publishing replaces
the token: npm trusts one workflow in one repository, the workflow
proves who it is with a short-lived OpenID Connect token from GitHub,
and npm exchanges it for a short-lived credential that can publish
this one package. npm also records a provenance attestation that links
each version to the commit and the run that built it. The trust is set
up on a package that already exists, so the first version cannot come
from CI.

GitHub runs no workflow on a pull request that GitHub Actions opened
until someone with write access approves the run, and the ruleset on
`main` holds every merge until the required checks pass.

## Decision

- **Only the release workflow publishes**, through trusted publishing,
  with provenance. npm trusts `.github/workflows/release.yml` in this
  repository, running in the `npm` environment, which only `main` can
  deploy to. No npm token exists.
- **The job that publishes does nothing else.** An earlier job builds
  and checks the package and packs it with pnpm, which writes real
  versions where `package.json` says `catalog:`. The publish job gets
  the tarball as an artifact and runs `npm publish` on it, with no
  checkout and no install, so no dependency and no file from the
  repository runs where the publish credential can be minted. Other
  jobs open the version pull request and create the GitHub release,
  each with only the permissions it needs.
- **The version pull request's checks run once approved.** Before the
  merge, a maintainer approves the waiting workflow runs, and the
  checks run as they do on any other pull request.
- **Version 0.0.0 was published by hand**, once and without
  provenance, to create the package. Every later version comes from
  the release workflow.

## Considered alternatives

- **An npm token in the repository's secrets.** The common setup, but
  the token is a long-lived credential that publishes any version.
- **`changeset publish`, or Changesets' own publish step.** Fewer
  steps of our own, but in a pnpm repository both publish through
  pnpm, which has failed npm's token exchange in practice, and the
  publish step needs the full install in the job that can publish.
- **A GitHub App token for the version pull request.** Its checks
  would run without an approval, but the app's private key would be a
  long-lived credential in the repository's secrets.
- **Starting CI from the release workflow.** A run started with
  `workflow_dispatch` needs no approval, but CI would need a second
  trigger and a second way to find the commits to lint, and the
  waiting run would still sit on the pull request.
- **Staged publishing.** npm can hold a version from CI until a
  maintainer approves it with two-factor authentication. That adds a
  second approval to every release, after the merge that already
  decides it.

## Consequences

- Nothing stored anywhere can publish repo-kit, and each version on
  npm links to the commit and the run that built it.
- A release takes one more step: approving the version pull request's
  workflow runs before the merge.
- Renaming the workflow file or the environment stops publishing until
  the trusted publisher on npm is changed to match.
- Building and publishing in separate jobs makes the release workflow
  longer than a single job.

## Links

- [npm: trusted publishing](https://docs.npmjs.com/trusted-publishers)
- [npm: provenance statements](https://docs.npmjs.com/generating-provenance-statements)
- [GitHub: bot-created pull requests can run workflows if approved](https://github.blog/changelog/2026-06-11-bot-created-pull-requests-can-run-workflows-if-approved/)
- [ADR 0005](0005-changesets-for-versions.md): versions and changelogs
  from Changesets
