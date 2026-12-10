New to Zazzles? Read [SETUP.md](SETUP.md).

# Zazzles Remediation Skills

- Installer version `0.1.0-dev`, source commit `7be5468696454ddc22ac6daeeb932bb90f2bd78e`
- Full skills in `.agents/skills`
- Pointer folders: .claude/skills

[agent-rules.md](agent-rules.md) describes the additions to make to your repository's
agent rules. [config.json](config.json) holds team settings. [manifest.json](manifest.json)
records the installed files and hashes used by verification. Your agent saves specifications
in your repository's spec folder or `specs/` here. Local plans and findings stay in `runs/`.

From a Zazzles checkout, replace `../my-app` with the path to this repository. Update the
install using the same choices or provide new folder flags.

```sh
agent/install/install.sh --target ../my-app --detected --yes
```

Verify the installed files:

```sh
agent/install/install.sh --target ../my-app --verify
```

Preview removal, then repeat without `--dry-run` to confirm interactively.

```sh
agent/install/install.sh --target ../my-app --uninstall --dry-run
```
