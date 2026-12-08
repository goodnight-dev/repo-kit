# Changesets

Each Markdown file here is a changeset: the version bump that a change
calls for, `patch`, `minor`, or `major`, and its changelog entry,
written for users. `pnpm changeset` adds one.

The release workflow gathers the pending changesets into the version
pull request, which bumps the version, writes `CHANGELOG.md`, and
deletes them. [CONTRIBUTING.md](../CONTRIBUTING.md#releases) describes
the whole process.
