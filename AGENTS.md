# Repository Guidelines

## Project Structure

Preserve versioned HTML releases, PDF guides, PNG diagrams, and ZIP kits in the repository root. Inside `Pari-0.7-Kit.zip`, see `engine/pari.js` for the solver, `models/` for packs, `schemas/` for definitions, and `scenarios/` for examples. Consult `WORLDS.md` and `ENGINE.md` for semantics.

## How to Best Utilize Pari

Open `Pari-0.12.html` offline.

1. **Define context and vocabulary first.** Fix the observer, place, source, and time interval. Declare types, objects, and relations before adding rules.
2. **Edit drafts independently.** Before applying text or diagram edits, use **Compare** or **Compare drafts** to spot changes in meaning or test results.
3. **Merge packs carefully.** Start with one of 17 built-in packs or combine several on one board. In **Connections**, map different terms for the same concept. Prefix similarly named objects to keep them distinct.
4. **Verify template assumptions.** Apply transitivity only when the relation warrants it. Templates cannot verify that assumption. A forward implication never establishes its converse by itself.
5. **Keep checks independent.** Separate `validate`, `expect`, and `invariant` checks from constraints so Pari searches all admitted cases without filtering out failures. Use **Save audit** to capture vocabulary, options, observations, and proof data for replay and verification.
6. **Respect structural limits.** Stay within 64 types, 128 each of objects, relations, rules, and actions, and 4,096 total signed links. Outside dedicated numeric and probability views, Pari uses binary relations without general arithmetic or automatic probability calculations. Concept discovery cannot verify facts or infer social meaning independently.

## Development and Testing

Run from the repository root with a recent Node.js release.

```sh
workdir=$(mktemp -d)
unzip -q Pari-0.7-Kit.zip -d "$workdir"
cd "$workdir/Pari-0.7"
node engine/test.js
```

Use `node:assert/strict` in `engine/test-*.js`. Run individual checks with `node engine/test-core.js`. No coverage threshold is specified.

Test root HTML separately. In Worlds, open Harbour, follow Leave, move Echo from Tower to Harbour, and verify the attribution changes. Undo and run **Check round trip** for SVG recovery.

## Coding Style and Packaging

Use two-space indentation, camelCase identifiers, and CommonJS imports in Node tests. No formatter or linter is configured. Keep the workbench self-contained and compare the packaged HTML with the root copy before release.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short imperative subjects such as `Fix attribution after moving a Worlds frame`. In pull requests, identify the affected release, link relevant issues, and report automated and browser checks. Include screenshots for visible interface changes.
