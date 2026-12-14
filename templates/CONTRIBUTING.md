# Contributing

This guide covers how work is planned, committed, reviewed, and
released here, and the checks every change passes.

Everyone taking part agrees to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

<!-- The toolchain and its versions, the install command, and the command that runs every check as CI runs it. Name what each git hook runs. -->

## Workflow

Every change starts from an issue, opened from one of the forms: bug
report, feature request, or task. Branch off the default branch with a
name made of the Conventional Commits type, the issue number, and a
short slug, such as `feat/12-add-search`. One issue gets one branch
and one pull request.

## Commits

Commits follow
[Conventional Commits](https://www.conventionalcommits.org/): a header
of `type(scope): subject`, with the subject in the imperative and no
closing period, and a body that says what changed and why. The last
line names the issue, `refs: #<issue>`, which links the commit to it
without closing it. Every commit is signed.

## Pull requests

Open a pull request against the default branch. The template asks for
`Closes #<issue>`, which closes the issue when the pull request
merges, for what changed and why, and for how it was checked. The pull
request merges with a merge commit once its checks pass, which keeps
each commit of the branch as it was, with its signature.

<!-- The checks CI runs, by the names the branch rules require. -->

## Code style

The formatter and the linters settle style, and every rule is an
error. A rule may be broken at one site, a line or a function, never a
whole file, and the override says why; performance is a valid reason
when the override names the cost it avoids.

<!-- The tools, and any rule worth knowing before the lint points it out. -->

## Releases

<!-- How versions and the changelog work. Delete this section if the repository does not release. -->

## Security

Report a vulnerability privately, as [SECURITY.md](SECURITY.md)
describes, never in a public issue.

## License

By contributing, you agree that your contributions are licensed under
the [MIT License](LICENSE), the license of this repository.
