# Agent instructions

## Repository guidance

- Follow the development guidelines in [GEMINI.md](GEMINI.md) for code style,
  architecture, testing, and the standalone web UI.
- Use [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and the
  contribution process.
- Read the [testing guide](.agents/skills/run-tests/SKILL.md) before editing or
  debugging tests. Use the repository's `pnpm` scripts to run them.

## Before committing

Whenever you make changes, update [the fork comparison](docs/fork-changes.md)
in the same commit. Group features and fixes by workflow, revise entries when
behavior changes, and remove differences that are reverted or adopted upstream.

Run `pnpm lint` from the repository root. It must pass before you commit.
