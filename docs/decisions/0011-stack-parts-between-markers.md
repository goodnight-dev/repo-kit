# 0011. Keep each stack part inside its template, between markers

- Status: accepted
- Date: 2026-12-16

## Context

[ADR 0003](0003-templates-as-plain-files.md) gives a template a base
that applies to every repository, plus parts per stack that add to it,
and has the stacks recorded in the manifest select the parts. It left
open how a part is stored and how it joins its base.

The first template with parts is Dependabot's settings,
`.github/dependabot.yml`: an entry for GitHub Actions in every
repository, and an entry for each ecosystem that the repository's
stacks need, such as npm for a Node.js repository. An entry belongs in
a copy only when its stack does. Dependabot reads an ecosystem's
manifest or lock file in the entry's directory, and an entry whose
directory holds none fails each time it runs.

Four things shape the choice:

- A template stays a valid file of its own type, which this
  repository's checks read whole (ADR 0003). Prettier formats it, and
  zizmor audits a `dependabot.yml` wherever it finds one, the template
  included.
- repo-kit has no runtime dependencies
  ([ADR 0004](0004-node-built-ins-only.md)), and Node has no YAML
  parser.
- A copy has to be what Prettier prints, for whatever stacks the
  repository records, or the repository's formatter rewrites a copy
  that nobody edited ([ADR 0009](0009-placeholder-spelling.md)).
- Some parts serve more than one stack: `node`, `typescript`, and
  `react` all need the same npm entry.

## Decision

A part lives inside its template, as whole lines between two comment
lines: an opening marker that names the stacks the part is for, and a
closing marker.

```yaml
updates:
  - package-ecosystem: github-actions
    directory: /

  # repo-kit stacks: node, typescript, react
  - package-ecosystem: npm
    directory: /
  # repo-kit end
```

The template as stored is the copy for every stack, with the markers
in it.

To write a copy, repo-kit first selects the parts for the repository's
stacks:

- It keeps a part when the repository has any stack that the part's
  opening marker names, and leaves the part out otherwise.
- It drops the markers, so no copy holds them.
- A part it leaves out takes the blank line right before its opening
  marker with it, so the entries around the part keep one blank line
  between them.

It then fills in the placeholders of the text it selected, so a value
that only a part uses is needed only where the part is kept.

A part never holds another part, each opening marker has a closing
one, and a marker names only stacks that repo-kit knows. The tests
check each template for all three, and run Prettier on the text it
renders to for every set of stacks.

The markers are YAML comments, since YAML is the only file type with
parts so far. A file type with another comment syntax takes the same
words in its own comments, with its first template that has parts.

The manifest's `stacks` select the parts. `add` and `init` take the
stacks from `--stacks`, then from the manifest, and then, when they
write a template that has parts, from what they detect at the
repository's root. An empty list in the manifest counts as none
recorded, since every manifest written before the stacks existed holds
one. `check` uses the recorded stacks, and detects nothing.

## Considered alternatives

- **Part files beside the base**, such as
  `templates/parts/node/.github/dependabot.yml`, appended to the base
  where a comment marks the place. The base stays short, but a part
  alone is a bare list item rather than Dependabot's settings, so
  zizmor cannot audit it, and joining it to the base means indenting
  YAML. The npm entry, which three stacks need, would be stored three
  times, or need a rule for sharing one file.
- **Joining by structure:** parse the base and its parts, merge their
  `updates` lists, and print the result. No markers, but it needs a
  YAML parser and printer, which ADR 0004 rules out, and the printed
  copy would still have to match what Prettier prints.
- **A template for each set of stacks.** Each stays a plain file, but
  seven stacks make 128 sets, and each would repeat the lines that the
  others share.
- **An empty list as a record of no stacks.** Exact, but every
  manifest written before the stacks existed holds an empty list, so
  none of those repositories would get its stacks detected, and each
  would need `--stacks` once.
- **`stacks` left out of the manifest until recorded.** It would tell
  an unrecorded list from an empty one, but a release that reads the
  current format refuses a manifest without `stacks`, and the empty
  lists already written would still mean either.

## Consequences

- The template reads as the complete file, and this repository's
  Prettier and zizmor check it as one.
- A template with parts renders to as many texts as its parts allow:
  16 for Dependabot's settings, from the 128 sets of stacks. The tests
  run Prettier on each.
- Recording other stacks changes what a copy should be, as a changed
  value does: `check` reports an unedited copy as behind its template.
- A part is whole lines. A difference inside a line is a placeholder,
  or the repository's own copy, kept with a reason.
- A copy does not show which stack brought each entry in; the template
  does.
- A file type without comments, such as JSON, cannot have parts.
- A repository cannot record that it has no stacks while a stack's
  file sits at its root: the next `add` or `init` that writes a
  template with parts detects the stack again. Such a repository keeps
  its own copy, with a reason.

## Links

- [ADR 0003](0003-templates-as-plain-files.md): templates as plain
  files, with parts per stack
- [ADR 0008](0008-manifest-format.md): the manifest, which records the
  stacks
- [ADR 0009](0009-placeholder-spelling.md): the test that runs
  Prettier on each rendered template
- [Dependabot options reference](https://docs.github.com/code-security/reference/supply-chain-security/dependabot-options-reference):
  the entries and their ecosystems
