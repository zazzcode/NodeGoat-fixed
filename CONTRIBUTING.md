## Contributing

Contributions from community are key to make NodeGoat a high quality comprehensive resource. Lets make NodeGoat awesome together!

### Ways to Contribute
Depending on your preference, you can contribute in various ways. Here are tasks planned for [upcoming release](https://github.com/OWASP/NodeGoat/milestones).
You can also open an issue, sending a PR, or get in touch on [Gitter Chat](https://gitter.im/OWASP/NodeGoat) or [Slack](https://owasp.slack.com/messages/project-nodegoat/)

If sending PR, once code is ready to commit, run:
```
npm run precommit
```
This command uses `js-beautify` to format the selected JavaScript, HTML and CSS files, then checks the
project's JSHint rules in `.jshintrc`. Run `npm run lint` for the full repository lint check.

Use `grunt watch` to lint source and support JavaScript when it changes and reload the browser after
changes to application JavaScript, templates or CSS. LiveReload listens at `127.0.0.1:35729`.
`grunt run` starts the watcher alongside Nodemon. Run `npm run test:tools` to check these workflows
using temporary files.

The `grunt retire` check uses npm audit against the checked-in lockfile and fails
when the report contains a finding. The existing security suite expects its
browser prerequisite to be available in the test environment.

EditorConfig 3.0.2 requests Minimatch 10. The scoped override uses 11.0.12
outside that range. Run `npm run test:tools` to verify the formatter's glob
matching. Recheck the override and remove it when the parent accepts a
patched release directly.
