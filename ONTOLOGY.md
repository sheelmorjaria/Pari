# Pari 0.12 · Recursive concept formation and ontology

Open Pari-0.22.html locally in a modern desktop browser. Select Ontology. The guide walks through an admissions policy, a dictionary containing synonyms, an unreliable requirement and two agents whose vocabularies partially overlap. The ontology folder includes current models, their original expansions, both drawing formats, separate symbol keys, complete audits, synthetic observations and versioned forecast definitions.

## What is autonomous?

Given a validated model, Pari discovers reusable Boolean expressions, names each one, generates matching signs, reuses them in later rounds and checks every step. It builds two kinds of hierarchy. It groups logically equivalent terms and produces counterexamples to proposed equivalences. With an ordered observation stream, it selects and revises a forecast and keeps immutable versions. Given two vocabularies and an alignment of their primitive events, it constructs a negotiated dictionary. The defaults and limits below define the scope of those operations.

The modeller still supplies the event meanings, source rules, model checks, forecast target and evidence, and correspondences between independent primitive vocabularies. A structurally valid model can contain false assumptions. The examples, simulations and software tests provide no human comprehension data.

## Language and recursive expansion

Declarations come before a Lab or Ensemble model. Here is an excerpt.

```text
concept IsQualified = Badge & Trained
concept IsCleared = IsQualified & !Suspended
concept IsDayPass = IsCleared & Morning
concept IsGuided = IsDayPass & Escort
concept IsSolo = IsDayPass & !Escort
```

A term is an acyclic definition. A bare name on the right may denote an earlier term or an event. The connectives are ! for negation, & for conjunction, | for inclusive disjunction, and -> for implication. Precedence follows that order. Implication associates to the right. A direct alias is legal. Use parentheses for grouping. Names begin with an ASCII letter and contain up to 28 letters, digits or underscores. Reserved operators and duplicate names are rejected. A concept cannot shadow a declaration or replace a check.

Recursion here means composing a new definition out of earlier definitions. Self-reference, forward references and cycles are rejected. Each term has depth one plus the largest depth among its direct dependencies. A term over model events has depth one. Read as written validates supplied definitions and preserves unused declarations. Edit current vocabulary copies the accepted definitions to the starting editor for a new run. Undo and Redo store up to 25 recent model states. The two agents have an independent accepted exchange.

The primitive reading stops at named model events. An event can itself be produced by a causal equation in the original model. That equation remains in the expanded document. The definition mechanism does not replace interventions or make causal discoveries. It operates on the supported Boolean parts of cause, observe, ask, query, require, sense and report before validate, including local selectors and each side of given. It leaves the earlier context declarations, numeric expressions and validation clauses intact. The other workspaces remain available.

Use Concepts imports the accepted 0.11 document. Each distinct concrete template application becomes its own ordinary definition. Its parameter binding is substituted first. The old template remains available in Concepts. The 0.12 core does not generalise over higher-order functions. Use Studio imports the expanded model. Going back to Studio transfers the primitive expansion. Preserve a 0.12 audit to retain its ontology history.

## Discovery and retirement

1. Index repeated ordered subtrees whose outer connective is binary. Count occurrences only in eligible parts of the model. A negation can be part of a larger pattern. It is not learned on its own. The method uses neither observation labels nor validation statements to propose new terms.
2. A body of size s costs one node for each operator and literal. Charge s + 2 nodes for the definition and one for each reference. With u occurrences, the saving is u × (s − 1) − (s + 2). Reject nonpositive savings. Compare shortest expressions first, then larger savings, then a stable lexical ordering. Skip overlaps. Short expressions gain a chance to be reused in the next round.
3. If a whole matching expression already labels a question or rule, the generated stem uses Is with that label. Otherwise it combines short event fragments and connective hints. Collisions receive suffixes. The resulting word is a local identifier. It need not be a phrase people would invent.
4. Add the chosen definitions together and replace their exact occurrences in the model. Existing definitions are not searched internally. Later rounds can use references produced by earlier rounds. Stop when there is no profitable remaining match or a bound is reached. Additional labels can be authored in Source. This greedy procedure has no guarantee of a globally smallest dictionary.
5. Retire costly terms initiates a separate optional optimisation. Recompute the same saving from current references in the model and definitions. Inline the most expensive negative contributor in all descendants and model clauses, record its expansion and repeat until no eligible negative contributor remains. Protect the current forecast binding. Each retirement must strictly decrease node count and reconstruct the full original model. Ties at zero remain in place. Starting the process is a deliberate choice because an authored term can have value beyond its structural saving.

Four discovery rounds in Admissions reduce 171 nodes to 127. IsQualified initially saves 13 nodes. After use of IsCleared spreads, its two remaining references cost one node more than spelling it out. Retirement reaches 126 nodes and reduces depth from four to three. The original check outcomes and selected forecast meaning remain intact.

## Geometry and self-validation

Each purple definition frame introduces a sign, a word and a body. Later definitions and statements contain earlier signs. The centre identifies the outer connective, with an equality centre for a bare alias. The contour has three lobes plus the direct operator count, capped at eight. Dots on the rim encode the depth, up to sixteen. The contour and bearing depend on the word, its body and earlier signs. Collisions are resolved within a dictionary. Do not treat a sign as a globally unique identifier. Inlining or renaming an ancestor may change descendant signs.

The complete named SVG carries visible labels. The wordless SVG carries shapes and positions and needs its ordered vocabulary key. Use Open file for the key and then the matching SVG. The reader does not consult the original program or hidden instructions. This is a controlled SVG grammar. The explanatory graphs in Hierarchy and Meanings, individual signs and arbitrary pictures do not encode a complete program. A different well-formed key may give different readings.

For every accepted stage the engine checks language reconstruction, both geometric readings when within limits, expansion to exactly the original ordered tree and equality of the old validation report. A separate direct evaluation of nested definitions must agree with the earlier postfix evaluator on every Boolean assignment of the dictionary’s primitive inputs. That logical universe may contain cases excluded by the source model. Comparisons are truth conditions, not a count of empirical events or probability mass. The five Admissions definitions depend on five distinct inputs, giving 5 × 32 = 160 comparisons at the last discovery stage. Briefed occurs outside those definitions.

## Two hierarchies and a reversible merge

Construction records that one definition refers to another. Its arrows point from parts to compounds. Use of a term inside a negation or disjunction does not imply it. The meaning hierarchy points from a more specific truth set to a strictly larger one. It is computed independently from truth columns. It removes transitive shortcuts and shows one representative for each class. Contradictions and tautologies are flagged. Distinct meanings can be strictly ordered, disjoint or overlapping. A separating assignment has the fewest true inputs among the counterexamples, with deterministic tie breaking.

For each identical truth column, keep the first label as representative. Redirect references in a separate canonical tree and in the surviving definitions. Store removed definitions with their original indices and every changed reference with its original path and spelling. Re-evaluate the surviving definitions. The inverse patch must reconstruct the exact original text tree as well as the original ordered definitions. The integrated example has seven labels, four equivalence classes, three removed declarations and four redirected references. The original model remains executable. This avoids erasing syntax-sensitive distinctions in the underlying rule system.

## Evidence, concept versions and evaluation

Use a plain comma-separated table with generation first, one or more binary input columns, and outcome last. No quotes. Use consecutive rows for a batch and increasing positive integer identifiers between batches. The optional input format differs from the 0.11 train/test forecast task.

```csv
generation,Badge,Trained,Suspended,Morning,Escort,Briefed,outcome
1,1,1,0,0,0,0,1
1,1,0,0,0,1,1,0
2,1,1,0,1,1,1,1
```

These three lines illustrate the format only. Open ontology/partial.ontology.json to start at batch 2 with two discovered terms. Paste ontology/later-3-8.rows.csv in Evidence under Add later observations. Append evidence refuses changes to the already scored generations. To replace the entire series use Source or open a complete CSV. Keep inputs available at decision time. Missing input columns make the affected candidates unavailable.

Each supplied batch tests the previous forecast. If no term is active the forecast uses the previous weighted majority, with ties and the cold start predicting no. Score every available expanded condition. The four most recently supplied batches have weights 64, 16, 4 and 1, newest first. Missing generation numbers add no decay. The training update follows scoring. Divide weighted counts by 64 for effective rows.

- A challenger needs eight effective rows, at least two equivalent predictions of each truth value, and at least five percentage points less weighted error than the best constant.
- A supported incumbent remains viable while strictly better than the constant. Replacing a viable incumbent requires another five percentage points of advantage. Tied challengers prefer a smaller expanded formula and then lexical order. Equivalent labels remain visible in the candidate report.
- A version of the forecast is a definition bound to a selected concept. Revision chooses a different available meaning. Retirement removes the forecast binding when it no longer earns support. The system falls back to majority. Reinstatement creates a fresh version. Old definitions, labels and scores survive in the archive. A decision made after batch g first applies to the next batch.
- The revision mechanism changes a task-specific forecast. It does not silently rewrite the assertions of an old model or infer unrestricted new causal laws from a CSV. Formation of the underlying candidates comes from source structure.

The default data are synthetic. Batches 1–2 reward clearance, 3–4 reward a morning pass, 5–6 have no positive outcomes, and 7–8 reward clearance again. The 32 inputs recur, so 224 of 256 rows repeat a previous input pattern. The live policy has 24 classification errors and the rolling majority 40. Predictions are binary, unlike the probabilities scored in 0.11. Evaluate deployment performance separately on newly collected cases.

The workbench also replays that same stream independently for each vocabulary. This retrospective comparison measures structural nodes, canonical text bytes, named SVG marks and, when present, replay errors. A step is dominated when a different step is no worse on every measured cost and strictly better on one. The undominated set is reported without assuming that the costs have equal value. Selection of that set cannot change old decisions. Structural pruning preserves the preceding online forecast record. The last table row independently evaluates the reduced vocabulary and can differ from that frozen record on other examples.

## Negotiation

Each agent supplies a local dictionary. Its terms are expanded before exchange. The alignment maps primitive names on the right to those on the left. Both sides must agree on these correspondences, including identical spellings. They are explicit and one-to-one. Without a match, comparisons involving those inputs remain unresolved. The system cannot prove an alignment is appropriate in the world.

The left evaluator uses complete truth columns. The right evaluator interprets expressions separately in its own ordering and returns its results through the agreed permutation. Their verdicts must agree for every aligned assignment. One shared name and sign are generated per accepted meaning, with aliases from both agents. Conflicting names remain private. The two evaluators run locally in a single process. There is no network protocol, external messaging or autonomous agreement about primitives.

Save agreement preserves the offers, map, accepted vocabulary, conflicts, pending pairs, dialogue and shared drawing. A saved agreement is independently replayable. Opening an agreement changes the Agents view only. A standalone .definitions.svg or .definitions.txt file in the kit is a dictionary excerpt for inspection. It has no executable Lab or Ensemble. Use the matching audit or agreement to reopen the complete record.

## Reproducible checks

From the extracted kit with recent Node.js, run `node engine/test.js`. No third-party packages are required. Here is a minimal API example.

```js
const { Ontology12:O, Demo12:D, Evidence12:E, Meaning12:M } = require('./engine/pari.js')
const model = O.analyze(D.access, E.demo().csv)
const reduced = O.analyze(model.source, model.csv, 16, true)
const words = O.fromDrawing(model.symbols, model.key)
if (words.base !== reduced.base) throw Error('Expansion changed')
O.check(O.replay(O.audit(reduced)))
const x = M.demo()
const agreement = O.agreement(O.negotiate(x.left, x.right, x.map))
console.log(model.review, reduced.metrics, agreement.result.shared.map(x => x.name))
```

Other API entries include O.read(text, csv), O.assess(document, csv), O.append(document, laterRows), O.fromConcept(conceptDocument) and O.restore(document.quotient). Glyph12.read(svg, key) can also read a definition-only drawing. The full reproducibility record is the audit. Replaying checks consistency with fresh computation. It cannot authenticate a sender. Source and observation rows are included, so share only authorised data.

## Limits and the reader pilot

A dictionary can have up to 16 concrete terms and 12 distinct input events for exhaustive comparison. The default budget is 16 formation rounds. Each body and its full expansion must fit the original expression grammar of at most 96 tokens and 1,024 characters. Underlying model and world limits still apply. Text-free geometry also needs a key of at most 2,048 entries, at most 60,000 marks and a drawing within the size limit. The workbench file input accepts up to 12 MB. Evidence is limited to 24 binary inputs, 64 batches, 4,096 rows and 240,000 characters.

The separate offline pilot in study/Ontology-study.html compares nested and expanded presentations in text and labelled geometry. Read study/Ontology-exercise.md first. All 16 schedules were simulated. No actual volunteer responses were collected. The workbench controls were tested in a simulated document. Browser rendering and human comprehension remain open measurements.
