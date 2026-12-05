# Repository rule recommendations

Review the items below. To apply an item, edit the named file at the repository root.
Keep the other sections of that file. The Zazzles section to copy appears at the end.

- `AGENTS.md` — **recommended**. Create the file with the section below.
- `CLAUDE.md` — **recommended**. Create the file with this import on its own line: `@AGENTS.md`.

Use the following section for each item that calls for it.

```markdown
## Dependency remediation (Zazzles)

Zazzles skills are in `.agents/skills`, `.claude/skills`.
Load `zazzles-dependency-remediation` for vulnerable dependencies. It names the companion skills when needed.
Start with `.zazzles/SETUP.md`. Settings are in `.zazzles/config.json`, and local run files in `.zazzles/runs/` stay out of Git.
Get the committer's answer at the skill's checkpoints before changing a dependency, pushing, or opening a pull request.
```
