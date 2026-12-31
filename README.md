# Pari 0.22 · Values and purposes

Pari is an offline workbench for exploring how observations, rules, and commitments shape decisions. Build a model, compare possible actions, and inspect the evidence behind each recommendation.

This release asks a question about a ferry service. Carrying more passengers today can leave too little reserve to keep the ferry running tomorrow. When does protecting that reserve become a goal in its own right?

## Get started

Download and extract the repository or clone it locally. Open [Pari-0.22.html](Pari-0.22.html) in a modern desktop browser with JavaScript enabled. The workbench needs no installation, build step, or internet connection.

For a visual walkthrough, see the [illustrated guide](Pari-0.22-Guide.pdf).

## Try the ferry investigation

1. Choose **Ferry service**. In **Act**, select **Follow immediate desire** once.
2. Compare the two suggested actions. Select **Follow the safeguard**, inspect the result, then undo that turn and choose **Follow immediate desire** instead.
3. In **Time horizons**, compare the daily and full-planning schedules. Check the next service after the final turn to see what each schedule leaves behind.
4. In **Justification**, withdraw one commitment. Which recommendations still have support when the observations stay the same?

The ferry records and actions are simulated. Pari can show what follows from the supplied assumptions. The people affected still decide how much priority to give service continuity.

## Save and replay

Use **Save audit** before closing the tab to preserve assumptions, evidence, and successive revisions. The [purposes directory](purposes/) contains 25 investigations. Try these ferry files with the corresponding controls.

| Control | File | What it contains |
| --- | --- | --- |
| Open audit | [Inputs](purposes/ferry.input.json) | Starting assumptions and records |
| Open audit | [Full audit](purposes/ferry.purposes.json) | Complete investigation for replay |
| Read a sign | [SVG](purposes/ferry.ledger.svg) or [text](purposes/ferry.ledger.txt) | Two representations of the same ledger |

## Development and testing

Use a recent Node.js release from the repository root. No third-party packages are required.

```sh
node engine/test-purpose22.js  # Check the purpose investigation
node engine/test.js            # Run the full offline suite
```

The suite uses scripted inputs. Check layout and interactions in a browser after interface changes. See the [recorded checks](audit/software-checks-0.22.txt) for the release results.

## Further reading

- [Start here](START-HERE.txt) covers revising a purpose and negotiating guarantees.
- [Technical reference](PURPOSES.md) includes a runnable Node.js investigation and model limits.
- [Contributor guidelines](AGENTS.md) cover coding conventions and pull requests.
