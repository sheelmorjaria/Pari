# Pari 0.13 • Grounding and conceptual evolution

Open Pari-0.22.html locally. In Grounding select **Run evolution** for the entire relay experiment. The illustrated guide explains the first four passive readings, the chosen experiments, the two rule versions and the changed translation. For a short independent test, try the five-line data set on page 7.

## Reproduce the results

Use a current Node.js release in the extracted directory. No packages or network connection are required. Run `node engine/test.js` for every suite. The transcript is in audit/software-checks-0.13.txt. To run just one suite use, for example, `node engine/test-ground13.js`. The bundled source in engine/pari.js is the computation used in the workbench. Run this example from the kit root.

```js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {Relay13:R, Ground13:G, Stream13:T, Dialogue13:D, Ontology12:O} =
  require('./engine/pari.js')
const read = name => fs.readFileSync('grounding/' + name, 'utf8')
const x = R.start()
const one = R.step(x, {type:'next'})
const manual = R.step(x, {type:'manual',controls:{Lamp:1,Open:0,Screen:0,Bypass:0}})
assert.equal(one.data.current.left.consistent,70)
assert.equal(manual.data.rows.length,5)
const first = R.finish(x)
const changed = R.finish(R.step(first,{type:'begin',regime:2}))
const all = R.finish(R.step(changed,{type:'begin',regime:3}))
const d = all.data
assert(G.verify(d))
assert.deepEqual(R.replay(all.snapshot), all)
assert.deepEqual(G.replay(d.snapshot), d)
assert.deepEqual(G.run(read('evolution.csv')), d)
assert.deepEqual(G.append(first.data,read('later.rows.csv')),d)
const {meta,batches} = T.parse(d.csv)
assert(G.predict(meta,batches[0].fit).ready)
assert.equal(O.read(d.dictionary.text).text,d.dictionary.text)
const game = D.play(d.meta,d.rounds,d.book,8)
assert.deepEqual([game.traffic,game.uncompressed],[285,744])
console.log(d.rounds.map(t=>[t.batch,t.action,t.label,t.novel]))
```

## The contract for observations

Use plain comma-separated ASCII with one header. No quoting, escaping, missing cells or blank records. In order, supply batch, kind, a block of control.Name columns, a block of left.Name columns, a block of right.Name columns, and outcome. An example with two controls follows.

```csv
batch,kind,control.Power,control.Dial,left.A,left.B,right.X,right.Y,outcome
1,see,0,0,0,0,1,0,0
1,probe,0,1,0,1,1,1,0
1,probe,1,0,1,0,0,0,1
1,probe,1,1,1,1,0,1,1
```

* Each block has the same width from one to six. A name starts with an ASCII letter followed by up to 23 letters, digits or underscores. Names are distinct within a block. The parser rejects reserved internal forms including given, constructor, prototype, toString, hasOwnProperty and specified Pari names used by generated models. Use short simple field names.
* Every reading, control and outcome is 0 or 1. A row has one positive batch number of up to six digits and a kind. Use see for observation and probe for a deliberate intervention. Put test rows last in their batch. Every batch needs a learning row. Use up to eight strictly increasing batches, 512 total rows and 125,000 characters. The parser assigns E1, E2 and so on in file order.
* Each batch is a separate stationary experiment. Supply its boundary. Alignment and outcome learners refit independently inside the batch. The previous accepted rule and sensor assignments are challenged on the next batch. Learning is separate from evaluation. Only the final gate can use reserved results to veto adoption. To publish, every control setting must occur in the learning or test rows of this batch. A batch with full learning coverage can still pass without tests. The independent test count is then zero. Report this explicitly.
* **Append batch** accepts later rows without a header, recomputes every earlier decision and rejects changed prefixes. Editing the entire CSV starts a new analysis. A CSV cannot certify that an intervention occurred or that rows were actually withheld by the data collector.

## How a word originates

1. Induction13 learns separately from each local vector and its outcome. It enumerates conjunctions and disjunctions of up to four signed sensor occurrences, including repetitions. It collapses equal truth tables over every possible assignment. There are 1,254 distinct functions for four inputs. It prefers fewer leaves, then fewer negations, a parenthesis cost and a deterministic key. Its proposals include sensor names, an expression and a sign. A leading candidate is tentative while other functions agree on the evidence. It requires both outcomes and refuses contradictory or unexplainable observations. No ready-made outcome formula is supplied.
2. Alignment13 tests all signed one-to-one maps from the right vocabulary to the left, using only paired readings. A match needs both sensor values and agreement in every surviving map. Its alternatives and mismatch counts help diagnose failures. It never installs a nearest incorrect map.
3. Experiment13 independently considers every switch and its inverse as the possible meaning of each sensor. A primitive needs a unique fit and at least one pair differing on exactly that switch, with one or both rows marked as probes. It keeps the pairs, origin row, rejected alternatives and counterexamples. This interpretation assumes a stable environment with independently settable controls. A binary channel measuring a compound function can defeat it.
4. Ground13 first favours settings that isolate controls. When translations and grounding permit, it chooses an unseen assignment that maximises the smaller side of the split among the surviving left functions. Relay13 executes the chosen setting in the simulator. With external CSV, inspect the proposed setting and supply the actual measurements. The planner never queries the hidden formula. The simulator and batch boundaries are part of the experimental design.
5. Evolve13 rewrites both expressions over the controls. Their equivalence, wiring and round trips must hold on all possible control assignments. A unique function in each dialect, complete bijective groundings and an unambiguous alignment are prerequisites. The simplest one-sensor baseline is scored for comparison only. A previously accepted explanation competes with the shared candidate when both pass and denote the same function. Fitting errors and expression size rank these contenders. The selected function is frozen before reserved failures can block it.

## Revision, refusal and translation repair

A reserved mismatch of either local rule, the proposed shared rule, the assignment of sensors or the inter-agent map blocks adoption. A rejected batch remains visible. Only the latest successful batch supplies an inherited rule. A stable mapping can coexist with a failed outcome prediction. A changed mapping can coexist with an unchanged outcome function.

| Decision | Interpretation |
| --- | --- |
| defer | More evidence or a different model is needed before first adoption. |
| provisional | Both observers agree but at least one setting is missing. No publication or transmission. |
| invent | First accepted control function. |
| revise | A previously unseen function has replaced the active one. |
| remap | Same control function, changed wiring or translation. |
| retain | New observations support the current function and wiring. |
| reinstate | A previously archived function fits again. |
| suspend | Insufficient support to continue using a prior function in the new batch. |
| quarantine | A proposed publication failed a reserved check. |

A record's book is the chronological list of distinct meanings. The rounds are the actual decision history, including returns to an earlier version. A prior dictionary may still be available for inspection after suspension. Check the current certified flag before acting. A certificate is conditional on the model, evidence, test coverage and assumptions.

Publication finds signed controls necessary for every positive assignment of every archived rule. Two or more such conditions become a shared base. Substituting those constants leaves each version's residual condition. A difference definition records the settings gained or lost between consecutive distinct versions. Every expansion must preserve the original truth table. The engine uses the previous Ontology workspace to recover text, labelled geometry, and a drawing plus key. A uniform Lab model enumerates assignments. Its coin weights carry no empirical probability claim. A dictionary file alone omits how each term came to be learned.

## A unique candidate can be wrong

Open grounding/three-way.csv. The true external outcome is 1 if an odd number of Pump, Heat and Drain are on. Vent is irrelevant. The learner receives no formula. Both observers settle on the same wrong rule after seven observations. Within their grammar, it is the only consistent function. They propose `Pump | !Vent & (Drain | Heat)`. At E8, Pump and Heat are on together. The candidate predicts 1. The correct observation is 0. The candidate misses seven of nine reserved settings.

Remove the nine test rows and analyse the prefix. It is provisional. Rule discovery lists the missing settings. Restore those rows as tests in the same CSV to see quarantine. Marking all rows as probes instead makes the three-way function unexplainable in this grammar and leaves no independent tests. This synthetic case motivates exhaustive publication checks for the finite profile. The learner still cannot identify a missing variable, recover an arbitrary hidden mechanism or repair its own grammar.

The supplementary engine/test-environments13.js builds five synthetic mechanisms under 12 pairs of sensor assignments each. Four mechanisms fit the grammar. All 48 runs reproduced the corresponding results on all 16 assignments, including 265 reserved observations across runs. The fifth mechanism was the three-way challenge. In all 12 wirings the untested candidate would have been wrong. The reserved tests stopped publication. These trials share mechanisms and use deterministic data.

## What counts as a better shared language?

Dialogue13 compares repeated translated formulas against teaching a common short word to both receivers. The taught definitions are local. Before reuse, each is tested on the entire assignment space in its current wiring. A receiver that needs a repair pays for a new declaration. Valid formulas, declarations and word references cost their UTF-8 sizes plus one LF apiece. Count both directions, with a tie going to explicit formulas. Uncertified rounds send nothing. Selection is greedy in each batch and assumes the specified number of references is known. Setup, vocabulary search, geometry, transport and observation costs are excluded. The separate single-name estimate in a round's code field concerns only that generated long control-language name.

The relay's first rule misses E20 under the changed mechanism. The revised rule changes the classification of 1111 alone. The sensor swap breaks the old mapping at E37. The two accepted rules together yield four definitions including a base and a difference. The complete run includes 12 passive readings, 26 interventions and 10 reserved outcomes. Only two reserved outcomes are positive. All observations are synthetic. The controlled comparison tests explicit competing rules and communication strategies within one design. It makes no claim about open-ended natural language, optimal vocabularies or human comprehension.

## Files to inspect

* grounding/index.json lists the eight primary examples. Each has a CSV and either a relay action record or an observation audit. Start, two, first and evolution are successive checkpoints. Passive, conflict and fault exercise refusal. Parity is an unrelated three-control task with all eight settings used for learning and no independent test. The additional three-way challenge is separate from the index. Exports for accepted dictionaries include .ontology.txt, .ontology.svg, .key.json and .symbols.svg.
* grounding/discovery.csv tracks the first batch after each probe. grounding/dialogues.json gives alternatives, receiver checks and costs under four message budgets. Append grounding/later.rows.csv to grounding/first.csv to reconstruct the final stream.
* Save audit records the relay actions or canonical CSV and results. Verify and replay recomputes the record and checks for disagreement. It can detect inconsistent edits. Coordinated replacement of the observations and their conclusions is outside its scope.
* study/Grounding-exercise.md explains the offline pilot and researcher key. Give volunteers only study/Grounding-study.html and a schedule number. All packaged pilot checks used scripted input. Real browser layout, accessibility and human comprehension remain unmeasured.
