# CyberYozh Posts

[![CI](https://github.com/danealton/cyberyozh-posts/actions/workflows/ci.yml/badge.svg)](https://github.com/danealton/cyberyozh-posts/actions/workflows/ci.yml)

Posts and comments from JSONPlaceholder on Next.js 16. The text of each section is written before submission.

## Quick start

Runtime version, install and run commands.

## Checks

Gate commands: what runs before a commit, before a push and in CI.

- CI (`.github/workflows/ci.yml`) runs three jobs on every push to `main` and every pull request: the full gate without e2e, plus the dependency audit; e2e against the stub, with a trace of each failed test as an artifact; the Docker build checks and `npm run smoke:docker` against the live API.
- `npm run mutants:ui` mutates the code that only the e2e tests check and expects a named scenario to fail for each mutation; the list and the rules are in `tests/mutants/ui.ts`.

## Specification

Links to `docs/specs/`: requirements, contracts, layer boundaries.

## Decisions

Key choices with a short reason each; details in `docs/adr/`, if any.

## Limitations

What the service deliberately does not do, and known gaps.

- After a retry on the error page fails, Back returns to the top of the list instead of the card that was clicked. The loaded posts stay. Without the retry the place is kept; the likely cause is the router refresh that the retry of Next.js performs, but it is not confirmed. Restoring the place ourselves would compete with the scroll restoration of Next.js on every Back, and this case needs two API failures in a row.

## Next steps

What comes next and why it was postponed.
