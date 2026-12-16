---
'@goodnight-dev/repo-kit': minor
---

`repo-kit init` and `repo-kit add` find the repository's stacks when
they write a template that has parts, such as the Dependabot template,
and the manifest records none. They look at the repository's root:
`docker` for a `Dockerfile`, `go` for a `go.mod`, `node` for a
`package.json`, `perl` for a `cpanfile`, `python` for a
`pyproject.toml`, `react` for a `package.json` that names React among
its dependencies, and `typescript` for a `tsconfig.json`. They say
what they found, `init` before it asks, and the manifest records it.
`--stacks` names the stacks instead, such as `--stacks node,go`; a
name that is none of the seven is a usage error that lists them.
