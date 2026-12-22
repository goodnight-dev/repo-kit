---
'@goodnight-dev/repo-kit': minor
---

`init` and `audit` tell a Markdown issue template from a missing form.
Where `.github/ISSUE_TEMPLATE/` has a Markdown template of the same
name as a missing form, such as `bug_report.md` for `bug_report.yml`,
`init` leaves the form out and records nothing for it, so GitHub's
template chooser no longer lists the same template twice, and a later
`init` with nothing else to do says so without asking. `audit` names
the Markdown template in the form's line, and still counts the form as
falling short. To take the form, remove the Markdown template and run
`repo-kit add` with the form's path.
