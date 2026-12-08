# @goodnight-dev/repo-kit

## 0.1.0

### Minor Changes

- b4d5692: Add `repo-kit add <file>...`, which writes each template
  named into the repository and records the copy in
  `.repo-kit/manifest.json`. The first templates are the license, the
  code of conduct, and the EditorConfig.
- d29a5a4: Add `repo-kit check`, which reports each recorded copy as
  current, behind its template, different from it for a recorded
  reason, different with no reason, or missing, and exits with 1
  unless every copy is current or different for a reason.
