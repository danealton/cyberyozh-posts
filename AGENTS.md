# Agent instructions

Rules for coding agents working in this repository. What the service is and how to run it — see `README.md`.

## Commands

- Install hooks: the command from `README.md`, once after cloning.
- Fast gate (before a commit): lint, types, unit tests with 100% coverage.
- Full gate (before a push): the fast gate, secret scan, Dockerfile lint and format (hadolint, dockerfmt), workflow lint (actionlint), mutation testing, e2e.

## Workflow

- TDD: a failing test first, committed with the trailer `TDD-Phase: red`; then the minimal code that makes it pass.
- The specification in `docs/specs/` comes before code; every test names its acceptance criterion (`AC-…`).
- Commit only after the user approves.

## Do not

- Commit secrets (`.env*`, `*.pem`, `*.key`).
- Change agreed decisions without asking.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
