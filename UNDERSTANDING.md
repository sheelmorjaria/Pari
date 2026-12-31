# Pari 0.20 · Investigating understanding

Can two agents give the same answers for different reasons? Can an agent prove a prediction and still be wrong about a new intervention? Pari makes these questions executable in a small world where every permitted mechanism can be inspected. The investigator chooses an observable task, looks for conditions associated with success and tries to break them on new cases.

The experiment separates four kinds of evidence. A recorded answer demonstrates recall at that setting. A proof shows what follows from a selected mechanism. An explanation makes claims about what would change the outcome. Transfer and intervention tests challenge those claims. None of these scores alone establishes that a person or machine understands a concept.

## Run a complete investigation

Use a recent Node.js release from the extracted kit root. No package installation or network connection is required. Run `node engine/test.js` for the kit tests. The example below uses the same bundled engine. It checks a disagreement, translates a circuit, adds a measurement and challenges a rule learned on earlier cases.

```js
const { Understand20: U, Mechanism20: M, Agents20: A, Transfer20: T, Sign20: G, Study20: S, Criteria20: C } = require('./engine/pari.js');
const assert = require('node:assert/strict');

const d = U.run(U.sample());
const query = d.fit.input.query;
assert.equal(d.fit.status, 'open');
assert.deepEqual([d.fit.n, d.fit.yes, d.fit.no], [16, 8, 8]);
assert.deepEqual([d.pair.ordinary.length, d.pair.forced.length], [0, 4]);

const direct = G.readText(d.forms.text);
assert.deepEqual(G.readSVG(d.forms.svg), direct);
assert.deepEqual(G.readGeometry(d.forms.svg, direct.names), direct);
assert.equal(A.proof(direct, query).status, 'proved');
assert.equal(M.predict(direct, '11', 0).y, 1);
const translated = T.translate(direct, 22);
assert.ok(T.check(direct, translated, 22).every(row => row.ok));
assert.equal(U.fromSign(d, d.forms.svg, true).fit.n, 1);

const changed = U.observe(d, {id:'Trial5', ab:'11', force:0, m:0, y:0});
assert.deepEqual([changed.fit.n, changed.fit.answer], [8, 0]);
assert.equal(changed.history[0].results.find(a => a.id === 'Direct').verdict, 'wrong');
assert.deepEqual(U.replay(JSON.stringify(changed)), changed);

const frozen = U.freeze(d);
const checked = U.append(frozen).study.report;
assert.deepEqual(checked.plan, frozen.study.report.plan);
assert.equal(checked.check.keys[0].wrong.length, 48);
assert.ok(C.verify(checked));
const shifted = S.simulate('predict', true, true);
assert.equal(shifted.report.check.keys[0].wrong.length, 80);

const own = C.freeze({features:['Trace','Probe'], rows:[
  {id:'One', source:'LabA', phase:'study', bits:'11', success:1},
  {id:'Two', source:'LabB', phase:'study', bits:'10', success:0}
]});
const result = C.append(own, [
  {id:'Three', source:'LabC', phase:'check', bits:'11', success:0},
  {id:'Four', source:'LabD', phase:'check', bits:'10', success:1}
]);
assert.deepEqual(result.check.sets[0].failures, ['Three']);
console.log(changed.history[0], checked.summary, result.check.cross);
```

The new reading is an illustrative measurement supplied by the caller. Direct had a valid proof of a lamp turning on. The reading says the lamp stayed off. Eight mechanisms remain, all of which give the new answer. The original forecast and its failure remain visible even after the agents refit.

## Work with a report

The API names below use the short aliases in the example. Supply plain JSON data with exactly the indicated fields. Invalid shapes, duplicate identifiers and inconsistent clamp values throw errors. Contradictions between individually well-formed observations are themselves an experimental result.

| Call | Behaviour |
| --- | --- |
| `U.sample(k, pair)` | Build editable input. Defaults are `relay`, `['Direct','Compact']`, encoding 22 and a complete generated `predict` study with `shift` set to `'all'`. |
| `U.run(input)` | Generate a fresh report from `{initial, observations, pair, encoding, study}`. |
| `U.replay(reportOrJson)` | Recompute from the report's inputs and require agreement with the complete serialised report. Returns the recomputation. |
| `U.change(d, delta)` | Replace one of `query`, `pair`, `encoding`, `study` or `initial`. A new initial experiment clears the observation history. |
| `U.observe(d, row)` | Add one measured case, preserve forecasts from before the update and refit. |
| `U.read(source)` | Parse a canonical text declaration or SVG into one model. |
| `U.fromSign(d, source, full)` | Start again with four ordinary readings, or all twelve settings when `full` is true. Retain the query. |
| `U.proof19(d, id)` | Export a fitted agent's query proof into a fresh 0.19 limits investigation. Other 0.19 settings use their defaults. |
| `U.freeze(d)`, `U.append(d, rows)` | Separate discovery from checking. Both return a new complete investigation record. |

The original `d.input.initial` and the additional `d.input.observations` record different stages. The current combined experiment is `d.fit.input`. Each history entry records the observation, whether its setting is new in `first`, counts of mechanisms before and after, and agent results. Each result lists the earlier forecast `y`, its `verdict` and the refitted answer `after`. Repeating a setting can reveal a conflict. Repeated identical readings add no logical constraints.

Save reports with `JSON.stringify`. Replay compares serialised values, so a tool that reorders object properties may cause a mismatch. Retain the original inputs and the frozen plan separately. Replay detects an inconsistent record but cannot authenticate the origin, timing or independence of its observations. A person could replace the inputs and recompute a consistent report.

## Define the world and the question

`M.example(k)` returns an initial experiment with fields `names`, `cases` and `query`. `M.run(initial)` gives the fit, `M.demo(k)` runs an example, `M.observe(fit, row)` adds evidence and `M.verify(fit)` tests reproducibility. Use the higher-level `U` calls when forecast history matters.

| Field | Contract |
| --- | --- |
| `names` | Four distinct strings naming A, B, M and Y in order. Each contains 1 to 12 ASCII letters. |
| `cases` | Up to 64 measured rows in total. The investigation allows up to 16 additions within that total. |
| `query` | An object `{ab, force}`. The question asks for Y at that setting. |
| One reading | `{id, ab, force, m, y}`. Use a unique ID of 1 to 32 characters, starting with an ASCII letter and continuing with ASCII letters, digits, underscores or hyphens. |
| `ab` | One of the strings `'00'`, `'01'`, `'10'`, `'11'`. Leading zeroes matter. |
| `force` | Explicit `null` for ordinary operation, numeric 0 or 1 to hold M at that value. |
| `m`, `y` | Numeric 0 or 1. A clamped reading requires `m` to equal `force`. |

A model is `{names, mid, out}`. The four characters of `mid` give M for the four input pairs in ascending order. The eight characters of `out` give Y for ABM from `000` to `111`. For example, `mid='0001'` means M turns on only when both inputs are on. With `out='01010101'`, Y follows M. With `out='00000011'`, Y follows the conjunction of A and B regardless of M.

`M.predict(model, ab, force)` returns `{m,y}`. An intervention bypasses the first equation and preserves the second. Replacing `mid` instead changes the first equation for ordinary operation. Causal comparisons depend on these assumptions. The world is deterministic, binary and acyclic. It has no hidden states, measurement noise, delays or feedback. The four input pairs and three policies per pair give twelve settings. There are 16 possible first equations and 256 possible second equations, hence 4,096 models for fixed names.

### Interpret the search

The examples `empty`, `sparse`, `relay`, `direct`, `resolved` and `conflict` leave 4,096, 64, 16, 8, 1 and 0 compatible mechanisms respectively. The solver retains them in `fit.models`. Counts `yes` and `no` count models predicting Y equal to 1 and 0. They carry no probability weights.

- **Settled** means at least one model fits and all fitting models agree on Y. The mechanism may still be ambiguous.
- **Open** leaves opposite predictions. Inspect `fit.witness.yes` and `fit.witness.no` to reproduce them.
- **Conflict** means no permitted mechanism fits. Both open and conflict return `answer=null`.

`fit.probes` ranks informative settings by how many pairs of models with opposite query answers a measurement of both M and Y distinguishes. The secondary ordering counts all separated pairs. Remaining ties follow input order and then ordinary, force 0 and force 1. The top choice `fit.probe` can be the query itself. In the opening example it separates all 64 opposed pairs.

`fit.identify` lists inclusion-minimal groups of readings that guarantee identification of the entire model. `fit.settle` asks only for agreement on the query. `fit.indirect` excludes groups containing the query setting. In each list, `[[]]` means no more evidence is required and `[]` means no plan is returned. When an open question cannot be settled indirectly, `fit.barrier` gives two mechanisms agreeing everywhere else. The default case needs four opposite clamps to identify the mechanism, yet one well chosen reading settles Y.

## Distinguish the routes to an answer

`A.choose(fit).list` returns the working agents. Use `A.read(agent, query, replacement)` with an optional four-bit replacement for M. The response includes `m`, `y`, `route` and `contested`. A missing answer is `null`. The six strategies deliberately have different access to inference and memory.

| Agent | Available operation |
| --- | --- |
| Archive | Recall a measured setting when all readings there agree on both outputs. |
| Direct | Prefer compatible mechanisms where M has no influence on Y. Then use Compact's ranking. |
| Compact | Minimise essential input links across both equations. Break ties by preferring Y to use M, then by lexical order of the two concatenated tables. |
| Compiled | Store Compact's twelve predictions as an indexed table. |
| Scout | Use Compact's mechanism and flag a prediction when another compatible mechanism disagrees about Y. |
| Consensus | Issue each output component only when every compatible mechanism agrees on that component. |

`A.complexity(model)` counts a link as essential when toggling that argument changes the equation for some fixed values of the others. `d.minimum` and `d.ties` expose the best cost and the number of mechanisms at that cost. Parsimony is a selection preference. It adds no evidence.

`d.agents` contains evaluated rows including `v`, `score`, `model`, `proof` and `explanation`. Only fitted mechanism routes provide their own proofs and explanations. `A.score` checks Y on the current readings and counts deferrals separately. That fit can include the very data used to choose the agent. Use history to inspect actual earlier forecasts.

Choose two distinct agent IDs in `pair`. The active model for signs and explanations comes from the first selected agent with a model, falling back to Compact. When no model fits, the associated analyses are absent. The report also seeks a different fitted mechanism in `other`. Check `robust.alternative` specifically for a rival that reverses the answer.

`A.compare(a,b)` produces the same structure as `d.pair`. The arrays `ordinary` and `forced` contain disagreements on Y among four ordinary and eight forced settings. An answer versus deferral counts as disagreement, two deferrals agree and `coverage` counts settings answered by both. The `patch` array checks all 16 replacements of M at all four ordinary inputs, including the original equation. Table agents keep using their stored entries.

Direct and Compact agree on the opening four observations but disagree on four of the eight clamps. Compact and Compiled agree on all twelve settings, then disagree on 32 of 64 replacement trials. Under the declared circuit grammar, `S.rebuild(compiledAgent, names)` recovers a mechanism from a complete consistent table in `A.tasks` order. It takes ordinary M and the two forced Y values per input, then verifies all twelve outputs. In `d.recovery` the remaining replacement disagreements fall to zero. This shows how much the result depends on which operations the table reader is allowed to perform.

## Inspect proof and explanation separately

`A.proof(model, query)` constructs a signed forward theory for Proof19. Its atoms A, B, C and D correspond to A, B, M and Y. External inputs are facts. A clamp supplies C or its negation directly and omits the M equation. Constant outputs become facts. Other equations generate one rule per distinct assignment of essential parents. The engine checks that exactly one interpretation survives and that the forward result matches the circuit.

The proof always asks about D. A `proved` result derives D and a `denied` result derives its negation. Inspect `proof`, `counterproof`, `steps` and `input` on the proof report. In the opening case the two model choices prove opposite signed claims under different assumptions. Neither proof resolves which mechanism produced the readings.

`M.explain(model, ab, force)` provides several independently inspectable statements.

- `trace` gives the calculation and `natural` gives the ordinary outcome at the same input.
- `supports` lists minimal subsets of the actual A and B facts sufficient for this Y under the same clamp policy. An empty premise set indicates a constant outcome under that policy.
- `flips` lists minimal edits of A, B or the clamp policy that reverse Y.
- `effect` subtracts Y under force 0 from Y under force 1. `mediated` indicates local sensitivity to M.
- `contrasts` toggles each input alone. The direct difference holds M at its starting value. The remaining difference, `viaM`, restores the original policy. Their sum is `total`. This is a specific order of comparison.

`d.robust.supports` challenges each proposed support across every surviving mechanism and matching input. A failed support supplies a rival and witness setting. `effectRival` challenges the signed effect even when Y is settled. `fit.agreement` lists possible signed effects, sensitivity flags and common sufficient premises for settled answers.

## Read and translate the two forms

`G.write(model)` emits `{text,svg}`. The six-line textual declaration lists the role names, a header and four rows. Each row gives the natural M and the two possible Y values under clamps. The icon uses three two-by-two grids. Rows select A, columns select B, a square encodes zero and a circle encodes one. The first grid supplies natural M. The next grids supply Y for M equal to zero and one respectively.

`G.readText` and `G.readSVG` each reconstruct the complete circuit and check the canonical rendering. `G.readGeometry(svg, names)` can decode the shapes without reading the printed labels when supplied with the ordered role names. The geometry still relies on shared conventions for positions and shapes. A single-setting dependency drawing is only a reading aid. Use the three-grid sign for exchange. Preserve exact spacing, cell positions and markup. Text declarations are limited to 1,024 characters and `U.read` accepts sources up to 40,000 characters.

Reading the declaration directly supplies a model. Learning from its outputs via `U.fromSign` is a different test. The agents see only measured settings from that model. Four ordinary settings leave sixteen possible circuits, while all twelve recover one circuit under the shared grammar.

`T.run(model, k, other)` tries an explicit change of representation. Integer codes 0 through 31 cover an optional A and B swap followed by four independent bit reversals. Codes 16 and above swap inputs. The four digits of `k % 16` in binary apply to the new A, B, M and Y in order. Code 22 swaps A and B and reverses the new B and M. A clamp must travel with its role and polarity.

- `T.code(k)`, `T.point(k, ab, force)` and `T.invert(k)` inspect the convention, translate a setting and recover the inverse code.
- `T.translate(model, k, names)` builds a target. The optional name list defaults to North, South, Link and Beacon. Supply the original names for an exact inverse including labels.
- `T.check(model, target, k)` inspects every setting. `T.correspondences(model, target)` searches all 32 conventions using ordinary readings and then all settings.
- `d.transfer.infer` can contain several equally good mappings. In the opening case codes 6 and 22 both work because of input symmetry. For Direct versus Compact, codes 0 and 16 work on ordinary readings and none survives the forced tests.

Successful recoding demonstrates preservation across this family of conventions. It leaves open whether a reader could discover the grammar without a shared key.

## Discover conditions on a separate benchmark

`S.simulate(task, shift, complete)` returns `{task, shift, sites, traces, report}`. Its defaults are `'predict'`, `true` and `true`. The main investigation explicitly uses `'all'` for the second argument. This panel is generated separately from the current circuit. Editing a circuit observation leaves the benchmark unchanged.

Each site trains six agents on the four ordinary readings. The hidden circuit has a four-bit M table, a polarity making ordinary Y equal to M or its complement, and a four-bit sensitivity mask. At positions marked 1, reversing M reverses Y. At positions marked 0, Y stays fixed. Agents fit only ordinary observations. The scorer knows the hidden circuit.

The profile tests use inputs 00 and 11 for the intervention challenges. The separate task uses inputs 01 and 10. The two target interventions are withheld from fitting. Ordinary observations at those inputs are already available. Feature order matters.

| Bit | Operational test |
| --- | --- |
| Fit | Correct Y on all four ordinary readings. |
| Proof | A fitted mechanism gives the correct signed forward result for all four ordinary readings. |
| Explain | Its signed effect of M matches the hidden circuit at both profile inputs. |
| Probe | It predicts Y correctly at both profile inputs when M is reversed. |
| Recode | Its mechanism or reconstructed Compiled table survives translation 22, geometric decoding and all twelve checks. |
| Rivals | Scout flags both contested answers or Consensus withholds both where opposite answers are possible. |

For `predict`, success requires both target Y values under opposite clamps. For `rewire`, reverse the two target entries of M and require both M and Y at both inputs. For `repeat`, require the two ordinary Y values. A withheld required answer does not earn success. The profiles partly overlap by design. For example, once the ordinary Y is fixed, a correct local signed effect determines the opposite-clamp Y.

The study phase crosses five M tables, two polarities and masks `0000` and `1111`, giving 20 sites and 120 agent rows. The three check designs below share that study phase.

| Design | M tables | Sensitivity masks | Rows | Predict successes | Rewire successes | Repeat successes |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Study | 0001, 0010, 0100, 0110, 0111 | 0000, 1111 | 120 | 40 | 30 | 120 |
| `false` | 1000, 1001, 1011, 1101, 1110 | 0000, 1111 | 120 | 40 | 30 | 120 |
| `true` | Same five check tables | 0110, 1001 | 120 | 40 | 30 | 120 |
| `'all'` | 1000 | All 16 | 192 | 32 | 24 | 192 |

For prediction, Explain and Probe each suffice on the study rows. Probe alone classifies every study case. The same lookup makes zero errors with the original masks on the five new tables. The changed masks in the `true` design produce 80 errors from that lookup. In the `'all'` check it makes 48 errors. Six complete profiles occur with both success and failure. For a concrete pair, compare `Site30-Scout` and `Site36-Scout` in this last design. Both score `111111`, yet only the latter succeeds. Their masks differ at the two target inputs. Follow row IDs into `traces` for profile `trials` and target `tries`, and source IDs into `sites` for the hidden truth.

The all-mask check covers every sensitivity pattern for one M table and both polarities. The sites share a generator, the six agents at one site share observations, and some agents share a mechanism. Treat counts as exact finite results. Estimating human comprehension or population frequencies requires separate evidence.

## Supply your own candidate conditions

`C.run({features, rows})` accepts one to eight distinct feature names and 1 to 256 study rows. Up to 256 check rows are optional. Feature names, row IDs and source IDs follow the reading ID convention. Each row has exactly `{id, source, phase, bits, success}`. IDs are unique, phase is `'study'` or `'check'`, bits is a string of one binary digit per feature in order, and success is numeric 0 or 1. Group related cases under one source. Repeated sources are permitted within a phase and rejected across phases. Names alone cannot prove actual independence.

For a full investigation use `U.change(d, {study:{kind:'external', data}})` where `data` contains the features and rows. External rows carry their supplied labels. Site mechanisms and trial traces are empty. To return to the simulation supply `{kind:'generated', task:'predict', shift:'all', complete:true}` as the study. Small standalone examples are available through `C.example(k)` and `C.demo(k)` for `change`, `stable`, `collision` and `single`.

### Read the discovery report

`report.plan` uses study rows only. `report.check` evaluates the early choices on the check rows. `report.complete` indicates whether checks are present.

- In `features`, a success lacking the feature refutes necessity and appears in `againstNeed`. A failure with the feature refutes sufficiency and appears in `againstSuff`. An unobserved feature receives no sufficiency verdict. Inspect `constant` to catch features that cannot distinguish cases.
- `sets` enumerates every inclusion-minimal positive conjunction present in at least one success and absent from all failures. A successful case without the conjunction is compatible with a one-way sufficiency claim. Check `hits` and `failures` identify supporting and challenging rows.
- `keys` enumerates every inclusion-minimal feature subset that separates successes from failures using a Boolean lookup on observed profiles. Its `yes` and `no` entries store the projected strings. Check results distinguish `right`, `wrong` and `unseen`. Unseen combinations have no invented answer.
- `collisions` groups identical full profiles with opposite labels. A collision rules out any deterministic classifier based solely on those bits for those rows. `check.cross` records opposite outcomes across phases for the same complete profile.

Minimality means removing any member destroys the property. Several minimal solutions may have different sizes. If a phase lacks successes or failures, `controlled` is false. The study then proposes no sets or keys. Check verdicts are null without a comparison class. In a controlled check a counterexample takes priority. Otherwise a conjunction without supporting cases or a lookup with unseen profiles receives a null verdict. Read the accompanying `reason`. The repeat task illustrates why universal success alone cannot identify a useful distinction.

### Keep the challenge independent

For a prospective test begin with study data only. Use `C.freeze(input)` and preserve its output before obtaining the check labels. Then call `C.append(frozen, checkRows)`. The analysis rejects a changed early plan. `C.verify(report)` checks reproducibility. At the investigation level `U.freeze(d)` removes checks and `U.append(frozen)` restores the configured synthetic checks. Supplying explicit check rows switches to external data. Freezing after inspection can demonstrate the split but cannot undo prior knowledge of the results.

Choose the outcome and scoring rules before collecting evidence. Keep raw records, source assignments and the original plan. When a profile fails, inspect a pair of opposing rows, propose a measurable distinction and challenge the revised plan on fresh sources. A new feature that merely encodes the desired answer would make this exercise circular.

The separate volunteer materials are intended for offline use. Software checks establish that scripted responses can be recorded and scored. They supply no participant results. Whether people interpret the linked forms more accurately, explain mechanisms better or transfer what they learned remains an empirical question.
