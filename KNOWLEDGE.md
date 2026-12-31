# Pari 0.17 • Evidence and knowledge

Open Pari-0.22.html offline. Knowledge opens first. The eight-page guide covers the initial experiment and controls. Earlier workspaces remain accessible. The computational modules in the page and engine/pari.js are identical.

This release asks three distinct questions. A report inquiry asks when a vote merits a conditional answer. A switch experiment asks which causal conclusions follow in all compatible worlds. A matched spelling audit asks whether a communication convention changes which model an agent selects. They share an audit format and can be changed independently. Success in one never certifies the others.

Pari searches explicit finite languages. People still specify the possible grouping operations, the independent labels used for calibration, the price of error, the transfer tests, the space of causal mechanisms and the meaning of a byte. The program can challenge assumptions inside that boundary. It cannot prove the truthfulness of its evidence, universal independence, or that the final standard of knowledge is uniquely correct.

## Reproduce the results

Run `node engine/test.js` in the extracted kit using a recent release of Node.js. The recorded run used Node.js 24 without third-party dependencies. See audit/software-checks-0.17.txt. The following example runs in the same directory.

```js
const fs = require('node:fs')
const a = require('node:assert/strict')
const {Know17:K, Sign17:G, Causal17:A, Cases17:C} = require('./engine/pari.js')
const read = name => fs.readFileSync('knowledge/' + name,'utf8')
const frozen = K.replay(read('frozen.knowledge.json'))
const d = K.append(frozen,read('later.reports.csv'))
a.deepEqual(d,K.replay(read('echo.knowledge.json')))
a.deepEqual(frozen.x.plan,d.x.plan)
a.deepEqual(G.readText(d.forms.text),G.readSVG(d.forms.svg))
a.equal(d.x.by.report.no,5)
a.equal(d.x.by.guarded.no,1)
a.equal(d.proof.hidden.witness.extra,2)
a.deepEqual(d.x.plan.peers,['K37','K40'])
a.equal(d.x.result,1)
let z = A.demo('challenge')
a.deepEqual(z.necessary,['same0','same1'])
z = A.observe(z,0)
a.equal(z.status,'conflict')
z = A.withdraw(z,['same1'])
a.equal(z.status,'refuted')
a.deepEqual(z.bounds,[0.5,0.5])
a(A.verify(z))
const old = K.replay(read('shift.knowledge.json'))
const next = K.revise(old,C.followup())
a.deepEqual(next,K.replay(read('successor.knowledge.json')))
a(!next.x.passed)
a.equal(d.bias.expanded.id,'M4')
a.equal(d.bias.named.id,'M36')
a.deepEqual(d.bias.ranking.canonical,d.bias.ranking.expanded)
console.log('Report rule, causal challenge, revision, paired spellings and exact replay passed.')
```

## 1. What the record preserves

The knowledge directory contains 17 complete .knowledge.json examples indexed by decisions.csv, together with the initial CSVs, switch inputs and two representations of each proposed standard. The frozen plan, later observations and successor rows are separate files. The two larger benchmark results have their own Save controls.

| Audit entry | Contents |
| --- | --- |
| input | Raw reports and their error cost, causal starting point and action sequence, earlier 0.16 input, and any predecessor |
| x.plan | Study error graph, all 48 early scores, selected policy, equal scorers and best report-count policy |
| x.panels and x.trace | Decision totals, controls and individual predictions for resolved incidents |
| x.query, x.by and x.peers | The unresolved case, alternative groupings and tied rules’ answers |
| x.proposal, x.result | Proposed answer before safeguards and the conditional result after validation. Null means withhold. |
| proof | All minimal supporting subsets, deletion sensitivity, hidden-link analysis and a possible separating tally |
| forms | The selected counting rule expressed as canonical text and SVG |
| causal | All surviving worlds, witnesses, effect bounds, minimal assumptions, tests, conflicts, possible repairs and revisions |
| bias | Matched spellings, pair rankings, possible alternative winners and held-out scores |
| revision | The full previous report analysis, movement of its repeat panel and change in the selected rule |

Verify and replay reconstructs the contents from the inputs. It rejects an edited conclusion that disagrees with those inputs. The comparison checks ordered JSON after parsing. Retain the original file without sorting its keys. A coherent substitute history can still pass replay. Preserve the original evidence, source records and precommitted plan independently. The software neither authenticates origin identifiers nor monitors how often a researcher has inspected a test case.

## 2. Designing an evidence inquiry

The central question is binary, such as whether an indicator was on at a specified instant. Each case is a new occurrence of the same task. Each reporter supplies a yes (1) or no (0). A resolved case needs a separately established label. That label must have a justification outside the votes being evaluated. Treat labels inferred from these same votes as circular evidence.

Use Records to edit a CSV. The following lines illustrate the format, rather than a complete investigation. A complete example is knowledge/echo.reports.csv.

```text
case,phase,truth,channel,vote,roots
C001,study,0,A,1,C001A
C001,study,0,B,1,C001A
Open,query,?,F,1,QF
Open,query,?,G,1,QG
```

- Use unquoted fields. Identifiers start with an ASCII letter followed by up to 31 letters, digits, underscores or hyphens. Identifiers are case sensitive. Up to eight channel names are allowed across the file, each at most once per case.
- Each report has one to five distinct observation roots separated by +. A root may appear in several reports within one case only. A channel is a persistent reporter. A root identifies the underlying observation. A case cannot have conflicting phases or labels.
- Supply study and choose together for a frozen plan. Supply both check and repeat as well for a completed inquiry. Each included phase has 8 to 256 resolved cases with both outcomes represented. Add exactly one query case with truth ?. The CSV limit is 750,000 characters and 8,200 report rows.
- Use Freeze plan before collecting later outcomes. For external evidence, append new check and repeat rows in Records. Test plan supplies later simulated cases only for an active built-in example. Loading a complete example and then freezing it demonstrates the mechanism. It does not establish prospective blinding.
- Review CSV starts a separate history. Undo and Redo retain up to 12 workbench states in memory. Save audit before closing the page. The separate switch and spelling inputs are included when the report plan is frozen.

### Derive the dependencies

All three methods treat competing votes symmetrically. A group casts one vote only when its members agree. A mixed group contributes to neither side.

| Method | Which reports share a vote? |
| --- | --- |
| report | Each report votes separately. Useful as a comparison vulnerable to duplication. |
| origin | Connected components of overlapping declared roots vote together. |
| guarded | Start with the same roots and also join linked, uncertain or previously unseen pairs. |

For each pair of channels, use only resolved study cases in which both appear with no direct overlap of their observation roots. Separate verified negatives and positives. In each stratum count cases where neither reporter was wrong (a), only the second was wrong (b), only the first was wrong (c), and both were wrong (d). The correlation of binary errors is

```text
phi = (a*d - b*c) / sqrt((a+b)*(a+c)*(b+d)*(c+d))
```

A pair is unresolved if either stratum contains fewer than eight usable cases or either denominator is zero. It is linked if both coefficients are at least +0.60. Other pairs with either absolute coefficient at least 0.60 receive caution. Remaining pairs are unflagged. A pair absent from study receives the unseen designation when evaluated. Guarded groups pool every category except unflagged. Connectivity is transitive. Even a caution about negative association can lead to pooling. This is a conservative design choice that can suppress useful evidence.

These thresholds are fixed hypotheses about what to count, with no statistical significance attached. Pooling a suspect pair is different from proving that one report was copied. Two accurate instruments may share a hidden failure rarely seen in the data. Higher-order dependence can coexist with zero pairwise correlation. The protocol cannot certify genuine joint independence.

In the default study D and E have distinct roots and make the same eight errors in 40 paired cases of each truth value. Both error correlations are +1. In the open query A through E share one root. Counting each vote gives 5 no and 3 yes. Pooling yields 1 no and 3 yes. The query label stays unknown.

### Discover sufficiency

Take the product of the three grouping methods, minima from one to four and opposition caps of none, zero, one or two. This yields 48 procedural rules. The leading side must strictly outnumber its opposition and meet the minimum. An explicit cap also bounds opposition. Any failure results in deferral.

The study fixes the error graph. The choice cases rank all proposals on loss. Wrong answers cost an integer from 2 to 20, default 4. A deferral costs one. A correct answer costs zero. Study loss breaks a tie in choice loss. A stable identifier determines the displayed rule among remaining equals. The audit records all early equals. Their query predictions must agree before the displayed answer can be used. Only the displayed policy receives a later approval decision. The policy is never selected again on the later outcomes.

A later panel passes if its loss is strictly less than the number of cases, no greater than both comparison losses, and at least one third of the cases receive a decision. The comparisons are K01, ordinary majority, and the best report-only standard on the early ranking. Both later panels must pass. A query may still be withheld for a tie or lack of support. A passed standard gives a conditional prediction. It is fallible.

In the bulletin example K37 and K40 tie on the early evidence. K37 permits any opposition compatible with a strict lead. K40 allows at most two opposing units. Four supporting and three opposing units would distinguish them. Pari searches increasing group counts through eight for a separating tally against a same-grouping rival. This is an experiment design. Obtaining seven distinct eligible units might require calibrating additional channels. At error cost 6, K39 wins initially but loses to the fitted report-only comparison on check. Changing the price after inspecting the outcomes is an exploratory comparison.

### Challenge the assumptions

Proof17 recomputes the grouping after removing any combination of reports. It finds the inclusion-minimal subsets that preserve the displayed proposal and their intersection. Removing one report from the complete case can have a different effect from asking whether it occurs in every minimal support. Removing an intermediate channel can even split a connected component. An abstention has no positive or negative support certificate.

For the hidden-link check, each group under the displayed rule becomes one initial unit. Pari enumerates every partition obtained by pooling these units, up to 4,140 possibilities for eight initial units. Combining two groups counts as one extra link. A merged unit must be unanimous. Keep the same thresholds, and report the smallest number of new links that can change the proposal. This is a sensitivity test of pooling, including when the original policy counted reports separately. It cannot split an earlier group or change a vote. The groupings are hypothetical and carry no probability weights.

In the default case, F and G, F and H, or G and H are sufficient pairs. None of the three is individually necessary. Of 15 possible coarser groupings, the original and all six one-link changes still give yes. Each of the remaining eight groupings defers. Merging F, G and H into one unit produces a tie. That possibility explains what additional provenance a human reviewer might seek.

## 3. Repeat or revise

The simulator in Cases17 uses a deterministic sequence and a nominal disturbance frequency of 0.21. It deliberately varies missing reports, copied measurements and hidden common errors. In the default experiment, A through C share a source, D and E share a latent error, and the other three channels have separate disturbances. The smaller study and altered-pattern examples vary those conditions. The choice of examples and costs was explored during development. Use independent evidence for external conclusions.

The 20 extra replications retain exactly the same early rule, error graph and price. Seeds 12001 through 12020 generate distinct later panels, each with new late roots. The proposed rule passes both tests in 14 of 20 pairs. See knowledge/replications.json for all losses. This is a stability diagnostic within one simulator, with a shared early plan. There is no population claim.

A changed failure pattern makes several channels err together on repeat. A successor moves the full previous repeat, with its verified labels, into study. Supply a fresh choice phase and optionally fresh check and repeat phases. The query and price must stay fixed. Reused historical case IDs or roots are rejected. This version supports one explicit predecessor per inquiry. The switch and representation experiments remain separate. In the example the replacement K41 defers on every later case, failing both the loss and coverage requirements. Its failure remains visible beside the predecessor.

## 4. Which causal commitments are necessary?

Open Causal test. Edit its JSON directly, or choose one of the eight examples. The input has rows, assumptions, goal and optional steps. A row supplies an ID beginning with a letter and up to 39 further identifier characters, a background A or B, a mode see or do, a binary switch x and a binary response y. Up to 64 initial rows are allowed. The response tables contain a natural switch value, the response under off and the response under on for each setting. Six binary entries give 64 possible worlds before evidence.

A see row constrains the natural switch and the matching response. A do row constrains only that response. The effect within a setting is its on response minus its off response. Average the two differences with equal weights. Bounds are extrema across compatible worlds. No prior over worlds is assumed.

| Term | Meaning |
| --- | --- |
| positive, both, A, B | Ask whether the average effect is positive, both effects are positive, or the effect in one named setting is positive. |
| same0, same1 | Require the same response in both backgrounds when off or when on. |
| sameEffect | Require equal changes under switching. |
| noHarm | Forbid a negative effect in either setting. |

All surviving worlds support a conclusion, all refute it, or the worlds disagree. No worlds gives conflict. Pari enumerates the inclusion-minimal sufficient subsets of active assumptions and their intersection. For each it retains one deletion-minimal set of observations. It also records the effect of each single removal. Inconsistency produces one minimal conflicting set and the available minimal assumption withdrawals. Contradictory measurements may admit no such withdrawal. Candidate justifications across the larger vocabulary are hypotheses only.

To choose a test, form pairs of worlds that answer the question differently. If the assumptions already settle the question, compare the surviving answer to opposing worlds excluded by those assumptions but compatible with the measurements. For each possible intervention compute the number of opposed pairs remaining under each outcome. Minimise the worst count, then maximise pairs separated. Remaining ties follow A off, A on, B off, B on. The design is one step ahead. It never sees a pending response. The user records an observation or tries a hypothetical branch. The workbench operates no physical equipment. The history records each choice and the former and new conclusions.

Assumptions fixed outside this search include deterministic, resettable settings, consistency, no interference between settings, perfect interventions, equal weights and exact measurements. Averaging over two persistent backgrounds does not establish a population effect. Repeated rows impose the same constraint, without adding votes.

## 5. Can a representation change the result?

Open a .primitives.json record from 0.16 or use the active Primitives workspace. Bias17 verifies the old inquiry, keeps the same eligible models, coefficients, learned weights, error costs and tie-breaks, and decodes both spellings of each model to identical semantics. Only the charge for message length changes. No new priority is fitted. The ranking precedes any later score check.

The expanded convention is the one used in 0.16. The alternative charges the length of a coined word inside the full formula. A canonical control expands before charging. The audit counts strict reversals separately from changes involving ties. To bound sensitivity to arbitrary mixtures of the two spellings, give each contender its cheapest encoding and its rivals their most expensive ones. Under a nonnegative message charge this tests exactly whether that contender could win.

| Simulated conditions | Changed ordering | Changed winner | Strict reversals | Eligible pairs |
| --- | ---: | ---: | ---: | ---: |
| 66 earlier combinations | 20 | 1 | 1,172 | 53,106 |
| 20 other Relay cylinder periods | 20 | 9 | 2,022 | 20,394 |

All 44 zero-weight controls kept their original ranking. Expansion restored the original order everywhere by construction. The additional periods use the same apparatus. A byte-sensitive reversal can be appropriate in a limited communication channel. It does not constitute evidence that one geometry is more truthful or easier for a person to understand.

## 6. Independent inspection and human testing

The computational modules Census17, Proof17, Causal17, Sign17, Bias17, Cases17 and Know17 are in engine/pari.js. The lower-level functions expect already checked structures. Use Know17.run or Know17.replay for complete input validation. Workbench audit imports are limited to 16 MB, and rule files to 50,000 bytes. Rule SVGs must retain the standard vector grammar. Sign17.readGeometry can recover the rule from the shapes without text. Sign17.readSVG additionally requires canonical geometry and labels. A sign conveys a procedure. The study data, actual error graph and approval remain in the audit.

- test-census17.js reconstructs error associations, components, candidate scores and decision gates. test-proof17.js independently enumerates report subsets and hidden groupings.
- test-causal17.js reconstructs the causal tables, minimal assumptions, conflicts and intervention choices. test-bias17.js checks alternative bytes, reachable rankings and the blindness of selection to later outcomes.
- test-sign17.js checks every rule in both directions, the underlying geometry, numerical thresholds and damaged inputs. test-bundle17.js replays the distributed investigations and tests revision integrity.
- test-workbench.js exercises 25 tabs under a simulated document. test-pilot17.js checks the volunteer task with software responses, including interrupted trials, consent, discard and local export.

Read study/exercise17.md before giving volunteers study/Evidence-study.html. Each reader sees 12 items using text, labelled geometry and both forms. They apply each standard before and after an extra report. The kit contains an empty response template. No people were tested and no live browser layout results are supplied.

The engineering tests establish consistency between the implementation and its declared rules within tested bounds. Testing whether those rules serve an actual community requires independent labels, documented sampling, prospective comparisons and real participants.
