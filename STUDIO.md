# Pari 0.10 | Geometry and metareasoning

Open Pari-0.22.html locally. Select Studio. Its inputs are two independent descriptions of one structured model. Choose **Pure geometry** to start with a complete drawing constructed directly from coordinates, without the generator.

## What is reversible?

An ordered tree represents a document. Operators are interior nodes. Names, parameters, measurements and other vocabulary items are leaves. Rectangular containment supplies the hierarchy. Text and geometry each have a reader and a writer.

- **Text first.** Parse the text into a tree, render the drawing, discard the source and read the drawing. Compare the recovered tree with the original.
- **Geometry first.** Read the drawing directly from the relative positions and shapes, produce text, parse it and draw again. Compare structures after normalization.
- **Independent drafts.** Paste a complete text and a separately authored drawing into the two inputs. Select Compare drafts. The first differing tree path is reported. Positions in paths are zero-based. The user-facing statement number is one-based. An identical set of tested outcomes can coexist with a structural disagreement.
- **Executable meaning.** After geometric analysis, the common evaluator checks types, references and well-formedness using the canonical spelling of the recovered tree. A malformed reference cannot be introduced by substituting a shape.

For a well-formed tree T and fixed vocabulary K the two round-trip conditions are readText(writeText(T)) = T and readGeometry(draw(T,K),K) = T. Resulting diagrams are equivalent up to layout. Colours, unused space, label positions, XML order, vertex winding, comments, redundant parentheses and whitespace may change. An imported left-facing arrow may reappear as a right-facing arrow with exchanged operands.

The geometric reader works in isolation with no source text, simulator, stored model or previous call to the renderer. The geometry test suite runs that reader in a new JavaScript realm. The handwriting example is an SVG written by placing coordinates directly. No OCR, computer vision or freehand recognition is involved.

## Scope and file types

The reversible fragment is the 62-operation Studio grammar for 0.9 Validate models. That includes Lab and validated Ensemble documents with a selected belief frame and nested scopes. The earlier Board, Context, Worlds, Ensemble and Validate tabs retain their own readers. The older metadata sheets are not Studio drawings. In Validate, load an older validation file. In Studio choose Use current Validate. This copies the accepted model and leaves the earlier workspace unchanged. To import a standalone Ensemble, load it in Ensemble and first choose Use current Ensemble in Validate.

| File | How to use it |
|---|---|
| studio/*.txt | Complete validated text. Open in Studio. |
| studio/*.named.svg | Self-contained geometric structure with visible leaf labels. |
| studio/*.symbols.svg | Pure geometric operands. Open the matching .key.json first. |
| studio/*.key.json | Ordered list of distinct vocabulary entries. No clauses or bindings between entries. |
| studio/*.review.json | Readable record of diagnoses and candidate trials. Inspect in a text editor. |
| studio/*.decision.json | Complete decision for replay. Open in Studio for fresh review, adoption and verification. |
| studio/hand10.svg | Independently placed example. Open hand10.key.json first. |
| studio/hand10-turned.svg | The same symbols with the query arrow reflected. Load hand10.key.json again. |
| reference/Visual-vocabulary.svg | Illustrated key for human readers. |
| reference/Polygon-vertices.json | Operator silhouettes on a 20 by 20 grid for compatible drawing tools. |

**Names** puts ordinary labels at the leaves. Only a single name or literal is allowed at each anchor. No clause, formula or operator strip is hidden in a label. **Symbols** uses circles, central figures and satellite dots for every leaf. Its SVG contains no text or metadata. The key is required for grounding those figures in the intended vocabulary. Arbitrarily renaming a complete key can produce a different, well-typed interpretation. The drawing alone cannot establish which lexicon its author intended. Compare with an independent source when this matters. A key chosen through Open file is consumed by the next file selection. A failed load cannot silently reuse the previous pending key. Save the key as well as the symbol drawing before closing.

An accepted document regenerates both editor inputs. Comparing drafts is non-destructive. Reading either input replaces both drafts. Changes to a draft do not affect the last accepted result. Undo and Redo apply to accepted states within the current session. The upper panel shows a rule selection by default. Full drawing shows the entire program. Saved Studio drawings always include the complete model.

## Drawing grammar

Use a flat SVG containing self-closing rect, polygon and circle elements and optionally simple text elements with x and y. Use absolute decimal coordinates. No groups, transforms, CSS, paths, external assets, scripts, title, description, instruction attributes or metadata are needed or accepted. The reader supports a limited set of paint and text attributes. Use one root svg and an optional viewBox large enough to contain all marks. Keep strokes and labels clear of other frames.

1. Stack top-level rectangular frames vertically in statement order. Leave gaps. Overlapping, tangent and crossing boundaries are ambiguous. Nested boxes are assigned to their nearest enclosing box.
2. Each rectangle has one direct polygon. Its silhouette gives the operation. Translate or resize vertices from the reference sheet. Recognition normalizes the polygon bounding box and rounds coordinates to a 20 by 20 grid. It accepts cyclic shifts of the first vertex and either winding. Use the supplied vertices when authoring by hand.
3. Most operations use prefix position. Put the mark to the left and the operands in horizontal order. A negative expression encloses one operand. A scope puts its mark on the left and stacks its header and statements vertically to the right, all inside the same frame. There is no separate end mark.
4. The binary marks and, or, implies, given and the six comparisons go between their two operands. A nested rectangle counts as one operand. An arrow reads from tail to head. Reversing its direction exchanges the roles while leaving the leaves in place.
5. For a named leaf, use a text anchor inside the frame. For a wordless leaf, place one central polygon inside a larger circle. The eight cores, in order, are square, diamond, up, down, right, left, plus and hourglass. The first eight entries need no satellites. Thereafter the optional dot sites begin at north with value 1, proceed clockwise by 45 degrees with weights 2, 4, 8, 16, 32, 64 and 128. The zero-based key entry equals the core index plus eight times the sum of those weights. A satellite sits at 75% of the radius. See the worked key and examples.
6. The SVG reader evaluates absolute geometry. It does not infer a hidden meaning from colour, SVG element order or IDs. It does not measure rendered pixels or guarantee contrast, visibility at a chosen zoom or absence of occlusion. Imported geometry is redrawn from the recovered structure. Unexpected marks, missing operands and unsupported presentations should be corrected at the source.

In Studio, **Draw a new proposition** lets you start with an event, enclose it in negation or connect it to a new signed event. Each new binary operation groups the complete expression built so far. Swap sides exchanges the top-level operands. Drag event chips to replace either operand. Back reverses a construction step. Name the result and add it as an invariant, possibility or, in a Lab, a new causal equation. The two draft editors handle more general nesting.

## What the reviewer does

Choose **Review rules**. The reviewer examines the accepted model. It keeps evidence, priors, questions, decision thresholds and checks fixed and searches a bounded set of changes to Lab cause and threshold clauses or Ensemble require clauses.

| Operation | What changes |
|---|---|
| Converse | Reverse one implication. |
| Connective | Change one AND to OR or one OR to AND. |
| Negation | Remove one negation, or negate a rule that consists of a single positive literal. |
| Threshold | Try the five other comparisons while preserving the axis and cutoff. |

For each candidate Pari reruns the full set of applicable checks for every agent. It compares input cases and outcomes, reports newly passing and newly broken checks, and gives an example of a changed consequence where available. The score counts the checks recovered minus the checks lost. It is a sorting aid. Eligibility requires all of the following.

- The starting model has not passed.
- The candidate passes for every agent with no lost test.
- No tested top-level invariant implication lacks a triggering case.
- At adoption, the current source and recomputed review agree with the reviewed version, and the repaired result also survives a geometric round trip.

The original requirements are locked during this review. Direct edits in the source and SVG editors can intentionally change requirements. Such an edit starts a new review. The reviewer never silently revises its own criteria or elevates an automatically generated question to evidence. Only an explicit adoption commits a suggested change. Undo restores the starting point. Save decision stores the reviewed source, candidates, selected ID, accepted text, both reports and comparison. Reopening recomputes them and rejects a discrepancy. This is reproducibility, with no authentication of origin.

The diagnostic layer detects some problems even when no candidate is useful. It looks for an untriggered antecedent on a top-level invariant implication, untested agents, empty evidence, zero eligible mass and calculation-only tests. In an Ensemble it reports a requirement that can be removed alone without admitting a new assignment. It can isolate an inclusion-minimal conflicting subset of universal, equivalence and existential checks by testing unrestricted Boolean assignments per agent. It also tests comparisons on a single common scalar for incompatibility. Failure to find a conflict is inconclusive. Other constraints and cross-variable relationships may still be incompatible.

**Two answers** has two viable revisions. Both predict 13/16 under the four independent fair inputs. For a permit alone, R2 refuses and R3 admits. The suggested possibility check asks about a refusal. Only append it to the original test set when independent evidence warrants it. Handle an equally good alternative as a hypothesis until a real observation or an explicit policy separates the candidates.

**Boundary** contains an intentional clash. Inclusive and Strict must agree everywhere, yet another check requires a case where they differ. **Beacon** passes while its antecedent never occurs among retained cases. **Archive** recovers eight check outcomes across two agents with one change. **Wind** forces the continuous value exactly onto the disputed boundary for one observer. The corrected rule passes the area test as well as the point test.

## Practical limits

The earlier VALIDATION.md and ENSEMBLE.md limits apply. Studio accepts up to 2,300 top-level clauses in the shared tree, up to 12 MB per input file and fewer than or equal to 60,000 primitive marks. Use names for more than 2,048 vocabulary entries. Very large models may exceed the drawing limit before the underlying model limit. Standard examples fit. Partial or unrecognized diagrams are rejected. Imported SVG must follow the flat profile above. Shape matching is deterministic and bounded, without a universal tolerance for freehand noise.

Review tests at most 32 single changes, with an additional budget of 98,304 case evaluations divided by the starting case count. Each valid candidate is fully re-evaluated. The intrinsic Boolean clash search uses at most eight distinct check variables per agent. The selected rule may be one of many extensions consistent with the tested cases. The search does not invent predicates, learn an arbitrary rule set, perform unbounded theorem proving, or certify the correctness of its own evaluator. The symbol grammar and formal syntax can share design errors. Their software tests do not establish that humans interpret the forms equivalently.

## Reproduce without the interface

From the extracted kit, use recent Node.js. Run **node engine/test.js** for the suite. The engine requires no external package. This example reads the hand-placed symbols before generating any drawing.

```js
const fs = require('node:fs')
const {Geometry10:G, Syntax10:S, Reflect10:R, Mirror10:M, Verify:V} = require('./engine/pari.js')
const key = JSON.parse(fs.readFileSync('studio/hand10.key.json','utf8'))
const svg = fs.readFileSync('studio/hand10.svg','utf8')
const tree = G.read(svg,key)
const d = S.resolve(tree)
console.log(d.runs[0].queries[0].p, d.status)
const turned = S.resolve(G.read(G.turn(svg,[4,2],key),key))
console.log(turned.runs[0].queries[0].p, turned.status)
const base = V.parse(R.tie)
const review = R.analyze(base)
console.log(review.tied, review.distinguish, review.probe)
const receipt = JSON.parse(fs.readFileSync('studio/gate-R1.decision.json','utf8'))
console.log(M.replay(receipt).status)
```

Expected outcomes are 2/3 pass, 5/6 fail, two passing alternatives with distinct permit-only outcomes, and pass for the saved gate decision.
