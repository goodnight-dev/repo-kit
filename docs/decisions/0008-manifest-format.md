# 0008. Record each copy in `.repo-kit/manifest.json`, by git blob id

- Status: accepted
- Date: 2026-12-08

## Context

[ADR 0001](0001-copies-and-a-manifest.md) keeps a manifest in each
repository that records, for each file repo-kit wrote, its template, a
hash of the text written, the values filled in, and the repository's
stacks. It left the manifest's name and format to the first commands,
which need them now.

Four things shape them:

- repo-kit has no runtime dependencies
  ([ADR 0004](0004-node-built-ins-only.md)), and JSON is the only
  structured format that Node reads and writes without one.
- A repository formats and lints its files, the manifest among them.
  Prettier puts a JSON array on one line whenever it fits there, and
  unicorn's JSON rules ask for `repository` in place of `repo` in a
  file's name, so `.repo-kit.json` would fail their lint.
- The hash tells an unedited copy from an edited one
  ([ADR 0002](0002-update-unchanged-files-only.md)). The update that
  comes later also has to show what a template changed since a copy
  was written, and a three-way merge would need the text as written.
- A repository records a deliberate difference by hand, so people read
  and edit the manifest as well as repo-kit.

## Decision

The manifest is `.repo-kit/manifest.json`, at the repository's root,
in JSON:

```json
{
  "version": 1,
  "values": {
    "holder": "Ian Goodnight",
    "year": "2026"
  },
  "stacks": [],
  "files": {
    "LICENSE": {
      "template": "LICENSE",
      "blob": "1b0b656a889e9d912fe6588c3b878a4800a2e0a8"
    }
  }
}
```

- `version` is the version of the format, 1. A change that an earlier
  release could not read raises it, and a release refuses a manifest
  in a newer format than its own.
- `values` holds the repository's values, by the names of their
  placeholders. They are recorded once for the repository rather than
  once for each file: every copy is rendered from them, so a changed
  value shows each copy that uses it as behind its template.
- `stacks` lists the repository's stacks.
- `files` holds an entry for each copy, by its path from the root:
  `template`, the template it came from; `blob`, the git blob id of
  the text written; and `reason`, present only when the repository
  keeps a deliberate difference, which says why.

The hash is git's blob id: the SHA-1 of a `blob <size>` header and the
text, with its line endings as LF, which is what `git hash-object`
prints for the file. repo-kit computes it with `node:crypto`.

repo-kit writes the manifest in the layout Prettier prints: two spaces
of indent, each object expanded, the stacks on one line, and a final
newline, with values sorted by name and copies by path. It reads the
manifest in any layout, and refuses a key it does not know, so a
misspelled `reason` fails instead of being ignored.

## Considered alternatives

- **`.repo-kit.json`.** The usual name for a tool's file, but
  unicorn's JSON rules flag the abbreviation in it, so every
  repository would need an exception for it.
- **`.repokit.json`.** The rules accept it, but it is spelled unlike
  the tool.
- **A name without an extension, such as `.repo-kit`.** No formatter
  or linter would touch it, and no editor would know it holds JSON
  either.
- **YAML.** Easier to read, and it takes comments, but reading it
  needs a parser that Node does not have.
- **SHA-256 of the text**, written the way npm writes an integrity
  hash. The stronger algorithm, but the hash finds nothing: to show
  what a template changed, repo-kit would need the template from an
  earlier release.
- **Values for each file.** Closer to the words of ADR 0001, but a
  repository that moves to a new owner would have to change the value
  in every entry.

## Consequences

- `git hash-object <file>` checks a recorded hash by hand.
- The text repo-kit wrote stays in the repository's history once it is
  committed, and `git cat-file blob <id>` returns it: the base that
  the later update needs to show a template's change, and that a
  three-way merge needs.
- SHA-1 collisions can be forced, but the hash only tells an edited
  copy from an unedited one. It is not a security check: anyone who
  can change a copy can change the manifest too.
- A checkout with CRLF line endings reads the same as one with LF.
- Prettier breaks an array that does not fit on one line, so the
  stacks stay on one line only while the list fits: all seven planned
  stacks take 78 columns.
- The repository holds one more folder at its root, with room for more
  of repo-kit's files if a later decision needs them.

## Links

- [ADR 0001](0001-copies-and-a-manifest.md): the copies and the
  manifest
- [ADR 0002](0002-update-unchanged-files-only.md): the update rule
  that the hash serves
- [Git objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects):
  how git computes a blob's id
