# Pari 0.11 · How a pattern earns a name

Open Pari-0.22.html offline. Concepts works with the validated Lab and Ensemble language from Studio. In Access, compare the normal and changed outcomes. In Signals, transfer the discovered vocabulary to Islands. In Too short? try the candidate that automatic selection declined. No network, package installation or data submission is needed.

## What has been learned?

A new term is a reversible definition. There are two supported forms.

```text
concept BadTraNoSu = Badge & Trained & !Suspended
concept XPeOrOvNoS(Arg1) = Arg1 & (Permit | Override) & !Storm
```

These are excerpts from two different examples. Declarations precede the first model line. One body is a fixed test, the other is a function of an event. In the second, a call with Reef replaces every occurrence of Arg1 with Reef. Calls take ordered, atomic event names. All other names retain their normal local interpretation. Expansion preserves parentheses through the operator tree. One term can occur in different agents’ statements without pooling their evidence.

An author may rename either discovery, or choose a rejected candidate to see how it performs. To enter a complete vocabulary, open Read or edit the concept language. Compare to original checks a proposed draft against the expanded editor. Read concepts adopts a new document whose expansion is its own reference. For an unchanged model with a new representation, compare before accepting. Keep the original or its audit for a later comparison.

## How discovery works

1. Parse the model. Index compound expressions in cause, ask, query, require, sense, report and observe clauses, including local for statements and the two sides of given. In a contextual ensemble the search starts with the ensemble section. It stops before validate. Neither held-out predictions nor correctness requirements supply training occurrences. Existing model text can itself encode the outcome, so choose it before examining test data.
2. Group subtrees by the exact sequence of connectives and operand positions. Repeated exact trees become candidates. For a family with different event names, lay the event leaves out in columns. Keep each constant column. Give a varying column a formal parameter. Give identical varying columns the same parameter. This restricted form of anti-unification preserves repeated arguments. Compare the whole group and bounded pairs, then rescan the full group for actual matches. Two distinct argument bindings are needed to discover a template. Reuse in a new document can occur only once.
3. Charge one node per operator or literal. An exact reference costs one, a call with k arguments costs 2 + k. The definition costs the body size plus 2 + k. Net saving is occurrences × (body size − reference cost) − definition cost. All text and drawing comparisons separately include the definitions. Full models are evaluated with their original checks.
4. Sort by decreasing saving, clauses covered and uses, then by fewer parameters, larger body and a stable lexical order. Greedily choose positive savings without overlapping paths. This is a deterministic heuristic. A globally smaller library might exist. Candidates that make the message longer can be tried manually. No predictive score feeds back into this choice.
5. Invent a mnemonic from event fragments, slot letters and connective hints. The stem is at most ten characters with a collision suffix when needed. The name is a local word. It needs a definition just as an unfamiliar sign does. Changing it can change byte length and the drawing. The expansion has to stay identical.
6. Generate the sign. The inside is the outer connective, the contour has three plus the number of Boolean operators in lobes, capped at eight. There is one rim dot plus one per formal parameter. Shape details and bearing depend on the definition and name. Collisions in one library are resolved in name order. The sign does not uniquely identify a concept worldwide. Share the definitions. Keep the same vocabulary key for a text-free diagram. The sign can change with the surrounding dictionary if a collision has to be resolved.

The dictionary has one layer. Recursion, nested calls, shadowing another concept and unused definitions are rejected. The system does not freely permute operands or identify expressions by coincident truth values on a sample. It learns regularities of ordered Boolean structure. It cannot invent a physical cause from correlations or infer whether two communities mean the same thing by Permit. Transfer matches the target’s actual expressions. It abstains on absent structure and rejects collisions or overlapping substitutions. It does not import source observations, likelihoods or fitted probabilities.

### Limits

Up to four parameters and eight active concepts. The search considers up to 128 pairs per shape, 8,192 overall, and 2,048 patterns including exact repetitions. It returns at most 64 candidates. Inspect diagnostics.truncated. The base language retains its model, expression and world limits. Concept text is limited to 240,000 characters. Use identifiers starting with an ASCII letter, up to 28 letters, digits or underscores. Matching is case sensitive. Text-free export additionally needs a vocabulary of at most 2,048 entries, at most 60,000 marks and a drawing within the size limit. The workbench accepts files up to 12 MB. The geometric reader accepts the controlled Pari SVG grammar. It does not perform image recognition.

## Three separate evaluations

**Explanation.** Structural saving answers how much repetition a shared definition removes. It does not tell a reader why a particular decision was made. For each distinct observer and argument binding, Pari compares the definition directly with the old evaluator throughout that observer’s enumerated cases, including zero-weight cases. It reports one positive and one negative witness when available. For each of the first 16 such bindings per definition with up to eight distinct inputs, it considers sets of facts taken from that witness in increasing size. A set suffices if no completion flips the output. All Boolean completions count here, even when the model would exclude some. A smallest set need not be unique. This is logical sufficiency without a causal interpretation. Operation counts charge all Boolean operators at the replaced sites, comparing full evaluation with reuse once per observer and argument tuple. They are theoretical counts, not runtime measurements.

**Prediction.** A table may be attached after discovery. Here is the input layout, with too few rows for inference.

```csv
split,Badge,Trained,Suspended,outcome
train,0,1,0,0
train,1,1,0,1
test,1,1,1,0
```

Use plain comma-separated text, no quoting, 1–20 uniquely named binary inputs, a binary outcome, 2–2,048 rows with both train and test, and at most 160,000 characters. All inputs must be known at forecast time. Measurements for events used by a compound predictor must be supplied as columns. Missing bindings are skipped and reported. The first 16 usable distinct bindings per active definition are eligible. One table represents a single forecasting problem. Local beliefs are not automatically combined into labelled examples.

The benchmark starts with a constant predictor and chooses at most one binary split. A leaf with s positives in n training rows predicts (s + 1)/(n + 2). The baseline can split on any original input. The augmented learner also has access to active definitions. A third comparator searches primitive-only trees to depth two. The objective is the training mean squared probability error, called the Brier score. Exact rational comparisons keep earlier choices on ties. The test score is the mean of (forecast − outcome) squared on held-out rows. Lower is better. The platform also prints classification errors at 0.5. These can disagree with the Brier ranking. Expanding the winning expression must reproduce every forecast and exact score. Access to a compound feature can help a constrained learner. The spelling alone adds no information.

All included data are synthetic. Access repeats the eight input combinations across splits. Shift changes only the held-out outcomes to depend on the badge. Tie uses the badge throughout. Signals and Islands enumerate binary combinations, assigning even parity to training and odd parity to testing. Each target uses its first site and the same designed policy. The Islands exercise transfers the formula and fits a new predictor on that destination’s training data. It does not test an unmodified fitted predictor or a domain where word meanings have changed. Repeatedly tuning definitions on the displayed test scores would contaminate the comparison. Freeze them first, use untouched cases, report repeated rows and consider a later or independent population.

**Communication.** Text is counted as canonical UTF-8 bytes without a trailing newline. SVG marks count polygons, circles, rectangles and text elements in the named drawing. SVG byte lengths are separate. Presentation cost can increase on one measure while falling on another. These are transport and representation costs. A short mnemonic or two visually similar contours might hinder readers. Use the volunteer pilot to assess that independently. The kit contains no human observations.

## Integrity and reuse

Each build writes and rereads compact language, reconstructs the named drawing and, within limits, reconstructs the symbol-only drawing with its key. The independent geometric reader uses boundaries, shapes and positions. It does not recover source from hidden annotations. Expanding the reconstructed tree must reproduce the original ordered clauses and the full validation report. Failure in the baseline remains failure. The protocol checks that a definition preserves a model. It cannot establish that the model is true.

Open a .concepts.txt or .concepts.svg file directly. For .symbols.svg, load the matching .key.json first. An external key is a convention, so a wrong yet well-formed key can change a reading. Compare to the intended source before reuse. Save audit stores the source, compact text, definitions, paths, diagnostics, checks, reasons, data and forecast results. An audit replay checks agreement with freshly computed results, including uncertainty and failure. It is not a signature, a proof of origin or a record of every human decision. Share it only if its source and data may be shared.

The concepts folder has 11 complete examples, a machine-readable index and saved forecasts where applicable. The No repeat example (none) has no CSV. Read the status field before treating a comparison as available.

## Reproduce in Node.js

Run the following from the extracted directory with recent Node.js. No external dependencies are needed.

```js
const { Concept11:C, Demo11:D, Predict11:P } = require('./engine/pari.js')
const fixed = C.analyze(D.access, P.sample)
const shifted = C.assess(fixed, P.shift)
const signals = C.analyze(D.routes, P.routes)
const islands = C.transfer(signals, D.transfer, P.transfer)
for (const model of [fixed, shifted, signals, islands]) {
  const recovered = C.fromDrawing(model.symbols, model.key, model.csv)
  if (recovered.base !== model.base) throw Error('Wrong expansion')
  C.check(C.replay(C.audit(model)))
  console.log(model.name, model.metrics.structure.saved, model.prediction.status)
}
```

For manual selection, pass an array of current candidate names as the third argument of C.analyze. An empty array keeps the full model. C.rename(document, index, name) changes the selected entry. C.read(text, csv) accepts a compact document. C.assess(document, csv) keeps the current vocabulary. C.transfer(document, expandedTarget, csv) looks for existing definitions in a new model.

Run `node engine/test.js` for the complete software suite. Its output is in audit/software-checks-0.11.txt. This includes geometry read in an isolated interpreter, independent comparisons of truth and reasons, malformed inputs, prediction controls, file replay, a simulated workbench and earlier releases’ regression tests. No human responses are used.
