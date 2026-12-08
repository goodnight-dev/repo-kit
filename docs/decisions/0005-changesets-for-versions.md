# 0005. Versions and changelogs from Changesets, not commits

- Status: accepted
- Date: 2026-12-07

## Context

repo-kit is published to npm, so each release needs a version number
and a changelog entry that tells users what changed. Commits already
follow Conventional Commits, and tools such as release-please and
semantic-release can compute the next version and write the changelog
from those commit messages.

A commit message is written for the history: what changed in the code
and why, for the next person reading the log. A changelog entry is
written for users: what changed in the tool they run. The two often
say different things, and one user-facing change can take several
commits.

## Decision

Changesets decides the versions and writes `CHANGELOG.md`. A pull
request that changes the published package includes a changeset: a
small file that names the version bump, patch, minor, or major, and
holds the changelog entry, written for users. A release workflow
gathers the pending changesets into a version pull request, and
merging that pull request publishes the release.

Conventional Commits stay, checked by commitlint, for the history
alone: a commit's type records its intent and never decides a version.

## Considered alternatives

- **release-please or semantic-release.** Either one computes the bump
  from the commit types and writes the changelog from the messages,
  which saves a step. But the changelog would then read like the
  commit history, and the version would follow from how commits
  happened to be labeled rather than from a decision about the
  release.
- **A version and a changelog edited by hand.** No tooling at all, but
  each release would depend on remembering every change since the last
  one, and nothing would tie an entry to the pull request that made
  the change.

## Consequences

- Every version bump and every changelog entry is written on purpose
  and reviewed with the pull request that causes it.
- A change is described twice, in its commits and in its changeset,
  each written for its own reader.
- A pull request that changes the published package without a
  changeset is caught in review, and a check can enforce it later.
- A release is a pull request that a maintainer merges; the release
  workflow does the rest.

## Links

- [Changesets](https://github.com/changesets/changesets)
- [Conventional Commits](https://www.conventionalcommits.org/)
