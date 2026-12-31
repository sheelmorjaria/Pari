# Pari 0.22 · Values and purposes

A ferry operator wants to carry as many people as possible today. After a run of crowded crossings, the ferry sometimes closes. Should preserving a reserve become an objective in its own right?

Pari investigates this question in stages. It looks for measurable conditions associated with later service, tests them on further records, checks their consequences in an explicit model and asks which commitments would justify applying them. You can change a commitment while leaving the observations intact. You can also introduce evidence that overturns an earlier proposal.

The ferry is a simulated example. Its records, transitions, service minimum and the community's demands are supplied premises. A discovered rule has a conditional, instrumental justification. The question of whether continuity deserves priority remains open to the people affected.

## Reproduce the investigation

Open Pari-0.22.html locally for the interactive workspace. To run the example below, use a recent version of Node.js in the extracted kit directory. There are no package dependencies. The aliases used throughout this reference match the example. Run `node engine/test.js` to reproduce the kit's software checks.

```js
const { Purpose22: P, Cases22: C, Discover22: D, Routes22: R, Joint22: J,
        Forum22: F, Sign22: G, Stress22: T, Significance21: S } = require('./engine/pari.js');
const assert = require('node:assert/strict');

const learning = P.run(C.sample('learn'));
const ferry = P.withChecks(learning, C.checks());
assert.deepEqual(ferry.discovery.basis, learning.discovery.basis);
assert.deepEqual(ferry.objective.policy, ['Reserve >= 1']);
assert.deepEqual(ferry.discovery.candidates[1].check.alarms, ['K1']);
assert.ok(D.verify(ferry.discovery));

const { short, protectedShort, long, protectedLong } = ferry.plans;
assert.deepEqual([short.max, protectedShort.max, long.max, protectedLong.max],
                 [24, 28, 34, 32]);
assert.equal(R.plans(ferry.graph, 'Ready', 5).length, 189);
assert.deepEqual(T.run(ferry.graph, ferry.review.policy), ferry.stress);
assert.deepEqual(ferry.stress.daily, [5]);
assert.deepEqual(ferry.stress.planned, []);
const strained = P.step(ferry, {type:'act', action:'Express'});
assert.deepEqual(strained.objective.desire, ['Express']);
assert.deepEqual(strained.objective.advised, ['Steady']);
const closed = P.step(strained, {type:'act', action:'Express'});
assert.equal(closed.location, 'Closed');
assert.equal(closed.history.at(-1).outcome.permitted, false);

const pause = P.step(ferry, {type:'mandate', name:'continuity', allow:false});
assert.equal(pause.objective.advised, null);
assert.deepEqual(pause.discovery, ferry.discovery);
const brief = P.step(ferry, {type:'horizon', days:1});
assert.ok(brief.review.rules[0].gaps.includes('possible loss'));

const [failure, reopen, ...fresh] = C.change();
const suspended = P.step(ferry, failure);
const restarted = P.step(suspended, reopen);
assert.equal(suspended.review.status, 'withheld');
assert.equal(restarted.discovery.candidates[0].check.status, 'untested');
const revised = fresh.reduce((d, e) => P.step(d, e), restarted);
assert.deepEqual(revised.objective.policy, ['Reserve >= 1 and Crew >= 2']);
assert.deepEqual(revised.plans.allowed, ferry.plans.allowed);
assert.deepEqual(P.replay(JSON.stringify(revised)), revised);
const fatigue = P.run(C.sample('fatigue'));
assert.deepEqual(fatigue.objective.advised, ['Steady']);
assert.equal(fatigue.plans.allowed.length, 32);

const ledger = revised.discovery.input;
const bare = revised.forms.svg.replace(/<text\b[^>]*>[^<]*<\/text>/g, '');
assert.deepEqual(G.readGeometry(bare, G.key(ledger)), ledger);
assert.deepEqual(P.read(revised.forms.text), ledger);
assert.equal(P.fromSign(revised.forms.svg).review.status, 'withheld');

assert.ok(J.verify(ferry.joint));
assert.deepEqual(ferry.joint.purposes.map(t => t.guarantees),
                 [[32,17,18], [30,20,20]]);
const old = S.run(S.sample('bridges'));
const crossed = P.from21(ferry, old, 'W10', [1,1]);
assert.equal(crossed.forum.joint.status, 'incompatible');
const aligned = P.step(crossed, {type:'forum', world:'W11', floors:[1,1]});
assert.ok(F.verify(aligned.forum));
assert.deepEqual(aligned.forum.joint.unanimous, ['East']);
console.log(strained.objective.advised, revised.objective.policy, aligned.forum.joint.unanimous);
```

The final line reports the proposed action at Strained, the revised rule and the bridge on which both earlier goals agree. The first and third cases concern different decisions. Importing a bridge example leaves the ferry's evidence and operating model intact.

## Choose a starting point

`P.sample(id)` and `C.sample(id)` return a starting specification. The default is `ferry`. `P.run(spec)` produces a complete audit. `C.modes` lists the presets.

| Preset | Question |
|---|---|
| `learn` | Which candidate rules fit the first four records? |
| `partial` | What if only a later success has been observed? |
| `ferry` | Which rule passes every test with a five-day horizon? |
| `surprise` | What happens when K5 contradicts the accepted prediction? |
| `revised` | What does the second generation discover and how is it checked? |
| `short` | Would the rule pass a one-day review? |
| `withheld` | What changes if maintaining future service has no mandate? |
| `doubt` | What if the evidence may come from a different setting? |
| `changed` | What happens when the same measured move leads to closure? |
| `fatigue` | Can a newly valued crew condition affect an operating choice in a changed model? |
| `conflict` | Can the community meet its stricter demands? |
| `blind` | Does any permitted conjunction separate the recorded outcomes? |
| `window` | Can both a lower and an upper limit be needed? |
| `together` | Can two measurements work jointly where each fails alone? |
| `bridge` | What common purpose can the earlier bridge travellers accept? |

In the kit's `purposes` directory, `decisions.csv` provides an index. Files ending in `.input.json` give starting specifications and changes. Files ending in `.purposes.json` include the recalculated results. Each corresponding `.ledger.txt` and `.ledger.svg` pair gives the evidence for the current generation. A ledger alone carries fewer claims than a complete audit.

## Supply a different investigation

The specification has two fields, `initial` and `steps`. For a first experiment, copy the result of `C.sample('ferry')`, edit its initial fields and use an empty list of steps. The supported input records have fixed fields. The engine rejects additional fields. Keep identifiers unique within each list.

| Initial field | Meaning and bounds |
|---|---|
| `ledger` | Evidence about later performance. Use `C.ledger()` for the eight opening cases. |
| `environment` | A deterministic transition model or `null`. Use `C.ferry()` for the opening system. |
| `horizon` | One to five successive moves, counted from the state under review. |
| `continuity` | Boolean commitment to protecting the declared later target. |
| `transfer` | Boolean assumption that the measurement relationship can be carried into this model. |
| `community` | A choice of scoring columns and minimum demands. Required with an environment and `null` without one. |
| `forum` | An optional comparison from 0.21. Use `null` for no import. |

`C.start(ledger)` creates a ledger-only specification. With `C.start(ledger, environment)` the default community selects columns 0, 2 and 3 with ferry-specific minima. For your own domain, replace that community with valid columns and appropriate floors before running it. The constructor starts at five turns and enables both commitments. Set them explicitly for your own inquiry.

The ledger has fields `features`, `target`, `floor` and `records`. Give one to five feature names, a target name and an integer floor from 0 to 100. Supply one to 48 records with distinct IDs. Each has an `id`, a `phase` of `learn` or `check`, an array of `levels` in feature order and a `later` target measurement. All numbers in a record are integers from 0 to 100. Start with at least one learning record, then place any checks after the learning records.

Feature names and record IDs start with an ASCII letter, followed by up to 23 ASCII letters, digits, hyphens or underscores. The same syntax applies to the target, environment, state and move names. Use distinct state names and distinct move names within each state. The target and feature columns are addressed by position, so choose names that make their roles easy to tell apart.

## Discover an objective from consequences

The opening success condition is at least four later riders. The operator initially measures Reserve, Cargo and Crew without treating any of them as a requirement. What measurable condition separates later successes from failures?

| Record | Phase | Reserve | Cargo | Crew | Later riders |
|---|---|---:|---:|---:|---:|
| L1 | Learn | 0 | 1 | 1 | 0 |
| L2 | Learn | 1 | 3 | 2 | 5 |
| L3 | Learn | 0 | 2 | 2 | 0 |
| L4 | Learn | 2 | 4 | 4 | 6 |
| K1 | Check | 1 | 1 | 2 | 5 |
| K2 | Check | 0 | 1 | 1 | 0 |
| K3 | Check | 2 | 4 | 4 | 6 |
| K4 | Check | 1 | 3 | 3 | 5 |

`D.parse(ledger)` validates and copies the records. `D.learn(ledger)` uses the learning rows only. `D.run(ledger)` also tests the proposals on the check rows. The complete audit exposes this report as `discovery`.

1. Classify each learning case by whether its later result meets the floor. If either class is absent, discovery reports `one-sided` and proposes no rule.
2. For each feature, find the minimum and maximum observed among successes. Use these as the tightest inclusive lower and upper bounds that preserve all successes. Discard a bound if it excludes no failure.
3. If a failure satisfies all the remaining bounds, its ID appears in `basis.obstruction`. This is a certificate of `inseparable` for this grammar. A disjunction or a different measurement could change the result.
4. Search conjunctions of the remaining bounds. Keep every separating conjunction that loses its separating power upon removal of any term. The resulting status is `proposed`. Minimality here is by inclusion. Longer minimal expressions can survive alongside shorter ones.

At most ten bounds and 1,023 nonempty subsets arise. The engine skips supersets of a known separating conjunction. `basis.examined` counts the masks actually tested. The search covers this particular grammar of tight bounds. Other cutoffs may fit the same learning data. The engine makes no claim that the observed cutoff is uniquely correct beyond the sample.

`basis.good` and `basis.bad` name the examples. For each candidate, `terms` contains the feature index, name, direction and cutoff. Each entry in `why` supplies successful cases on that boundary and failures that would be admitted if the term were removed. `D.holds(candidate, levels)` evaluates the conjunction. `D.test(candidate, records, floor)` scores it against a set of records.

In the example, both `Reserve >= 1` and `Cargo >= 3` separate L1–L4. K1 has very little cargo but five later riders. It refutes the second rule. The reserve condition has seen a success and a failure by K2 and survives all four checks.

### Freeze proposals before further checks

A candidate's `check` lists correct records under `right`. A `misses` entry predicts a pass when a failure occurs. An `alarms` entry rejects a genuine success.

| Check status | Interpretation |
|---|---|
| `untested` | No check records yet. |
| `one-sided` | All predictions are correct, but only one class of actual outcome has occurred. |
| `supported` | Both classes occurred and every check prediction was correct. |
| `refuted` | At least one check contradicted the rule. |

The `timeline` tracks these results cumulatively. Its `lost` list names rules that were supported immediately before a new counterexample. A rule can also be refuted on the first check. A later correct prediction cannot erase a contradiction in the same generation.

Use `P.withChecks(audit, rows)` for a nonempty array of check records. Each new record consumes one step. `C.checks()` supplies K1–K4. The engine verifies after every append that the discovery basis is unchanged. The records are synthetic demonstrations. Distinct record names and separate phases alone cannot establish experimental independence or eliminate selection bias.

## Model the consequences of acting

An environment has an `id`, a `start` state name and one to eight `states`. Each state contains its `id`, a `reference` move name and one to three `moves`. A move includes its `id`, a valid destination `to`, the current target value `now` and one measurement per feature in `levels`. The numeric limits match the ledger. Every state needs an available reference move.

`R.graph(environment, ledger)` resolves each move's later result by looking up the current score of the reference move at its destination. The reference is a standard probe of what the next state can support. The operator can take a different move when the next turn arrives. In the ferry model the probe is Steady at Ready and Strained, and Repair at Closed. These give 6, 5 and 0 riders respectively.

`R.moves(graph, state)` lists the available moves. `R.plans(graph, state, horizon)` enumerates every complete route, at most 243 per starting state. `values` contains the sum of target scores followed by the sum of each feature column. `breaches` counts moves whose destination probe falls below the floor, including the last move. `terminal` gives the final destination probe. The target total excludes this extra probe. Treating a feature as additive is a modelling choice. A reserve measured as a stock, for example, need not have a useful sum over time.

### Separate desire, evidence and permission

A desire is the set of all moves with the largest current target score. A candidate guard admits only moves whose measurements satisfy its terms. The revised greedy choice maximises the current score among admitted moves.

The historical evidence, simulated transition tests and reasons for adoption have separate roles. `review.rules` records the checks and lists the outstanding objections in `gaps`. A rule is conditionally licensed only when all of the following apply.

* **Historical performance.** The cumulative check result is `supported`.
* **Model agreement.** There is a transition model. At every move in every declared state the rule agrees exactly with whether the destination probe meets the floor. A discrepancy appears in `test.errors`. A state with no admissible move appears in `test.blocks` and also prevents adoption.
* **No loss and some gain.** The comparison below passes at every starting state, with at least one strict improvement somewhere.
* **Continuity.** The investigator grants the mandate to protect later service.
* **Transfer.** The investigator accepts the proposed use of the observed relationship in the model.

The two commitments can be withdrawn independently. Empirical support can remain unchanged while an instruction to act is suspended. The transition model is an additional assumption to inspect. A correlation in a ledger cannot show that manipulating a feature will cause the desired result.

### What the no-loss test compares

`R.investigate(graph, candidate, horizon)` considers every declared starting state. It compares two procedures, immediate maximisation and immediate maximisation subject to the candidate guard. At each step, every tied maximum remains possible. For each start the test requires at least one complete guarded greedy route. It then requires both inequalities below.

* The **lowest** guarded greedy target total is at least the **highest** original greedy target total.
* The **largest** guarded greedy breach count is at most the **smallest** original greedy breach count.

At least one inequality must be strict in at least one state. `test.noLoss` and `test.gain` are separate flags. A strict improvement on one measure cannot compensate for failure on another. `test.trials` reports the ranges for each start. The test is deliberately demanding when there are ties.

For the opening five-day comparison the ranges each reduce to a single figure.

| Start | Original riders | Guarded riders | Original breaches | Guarded breaches |
|---|---:|---:|---:|---:|
| Ready | 24 | 28 | 2 | 0 |
| Strained | 24 | 25 | 3 | 0 |
| Closed | 16 | 20 | 2 | 0 |

From Ready the original greedy route runs Express twice, repairs, runs Express and repairs. The guarded route runs Express once, followed by four Steady crossings. At Strained the unconstrained desire is Express with eight immediate riders. The licensed advice is Steady with five. The guard preserves a declared future possibility and improves the five-day comparison.

The supported result depends on the review horizon. At one day the operator starting at Strained would lose three riders under the guard. At three days the Ready comparison improves from 16 to 18, but the Strained comparison falls from 16 to 15. Of the five available horizons, only five days passes this review in the opening model.

### A stronger alternative benchmark

A planner with foresight can choose a lower immediate score. `R.panel(graph, state, horizon, candidate)` separates the four comparisons below. The rider totals below cover five days from Ready.

| Summary field | Maximum riders | One route achieving the maximum |
|---|---:|---|
| `short` | 24 | Express, Express, Repair, Express, Repair |
| `protectedShort` | 28 | Express, Steady, Steady, Steady, Steady |
| `long` | 34 | Steady, Steady, Steady, Express, Express |
| `protectedLong` | 32 | Steady, Steady, Steady, Steady, Express |

The no-loss result concerns the first two procedures. The final two rows show a different tradeoff. A planner can serve 34 riders by ending at Closed, which fails the final continuity probe. Requiring the guard costs this planner two riders and leaves future service available. Judging the guard requires stating the alternative it is being judged against.

`plans.horizons` shows these comparisons for one through five turns from the current location. `plans.paths` retains all routes. `plans.allowed` lists the IDs that satisfy the guard at every move. IDs identify routes in the current enumeration and may change when the starting state or model changes. `R.qualify` filters routes by a guard and an optional immediate-maximum requirement. `R.summary` returns the count, extrema of target totals and breach counts, and all route IDs tied at the best and worst totals. An empty route set has a null summary.

### Why a strict comparison against the optimal planner can never pass

`T.run(graph, candidate)` recomputes the comparison for all five horizons and all starting states. The audit stores this result under `stress` for the rule under examination. The field is null when the model or proposal is absent. `stress.panel` holds daily and full-planning comparisons for each horizon. `daily` and `planned` at the top level list passing horizons. `reversals` flags horizons at which the two verdicts differ. This test holds the rule fixed and varies the benchmark. It makes no changes to the historical evidence or mandates.

In the opening case the daily procedure passes at five days only. The full-planning comparison has **no passing horizon by construction**. Here is the reason for any starting state and horizon.

1. The unrestricted planner can choose every plan available to the protected planner. A restriction can only reduce or preserve the best rider total.
2. Any reduction fails the no-loss requirement. An empty protected set also fails.
3. If the totals tie, every protected optimum belongs to the unrestricted set of optima. Among the tied optima, the largest protected breach count must be at least the smallest unrestricted breach count. Strict improvement on the stipulated breach test is impossible too.

This explains why the comparison can never meet both preservation and strict improvement. The empty result exposes a limitation of that standard. It cannot tell us whether a guard excludes undesirable tied plans, offers useful protection to a short-sighted decision maker or warrants a sacrifice in maximum riders. Those are different questions. The unrestricted and protected totals and breach counts remain available for inspection.

The daily comparison escapes this limitation because a protected greedy choice can differ from every unrestricted greedy choice. The comparison of daily choices is the one used by the adoption procedure. The audit checks that the independently tabulated daily verdict for the selected horizon agrees with the rule's no-loss and improvement flags. Historical performance, consistency with probes and both commitments still have to be checked.

### Check what was authorised

Read `review.status` first. `conditional` means one or more rules passed every required test. `withheld` means the engine has proposals and none passed. If no proposals exist the discovery status explains the failure. `review.licensed` contains every passing ID. Passing rules must agree on every model move since they satisfy the same probes. The first passing rule supplies `review.policy` while `objective.policy` preserves all passing wordings.

A withheld rule can still be investigated. The displayed comparison uses the licensed rule when available, then the first historically supported candidate, then the first proposal. `examined` identifies this candidate. `plans.revised` may therefore be available as a hypothetical choice even while `objective.advised` is null. The latter field is the authoritative recommendation. A null value means there is no licensed advice.

## Revise a rule without losing its origin

`P.step(audit, event)` replays the previous audit, then recalculates it with the new event appended. Up to 32 changes are permitted. Every `history` entry retains the event, a before and after summary, a policy change category and any move outcome.

| Event type | Other fields | Effect |
|---|---|---|
| `append` | `record` | Add a check record and test the existing rules. |
| `reopen` | None | Archive the generation, admit all old checks into learning and require fresh checks. At least one existing check and room for another record are required. |
| `horizon` | `days` | Change the review horizon to an integer from 1 to 5. |
| `mandate` | `name`, `allow` | Set either `continuity` or `transfer` to a Boolean value. |
| `act` | `action` | Execute any move available in the current model state and record the result. |
| `terms` | `community` | Replace the community's scoring columns, floors and scope. |
| `forum` | `world`, `floors` | Reconsider an earlier 0.21 comparison in another compatible world or with new floors. |

An action need not follow the proposal. The outcome shows whether the move was immediately desired, permitted by the active guard and recommended after applying it. A simulated move changes the location. New observations enter the historical ledger only through explicit check records. This separation prevents a simulated prediction from automatically becoming evidence for itself.

`C.change()` gives the five events used by `revised`. K5, with measurements 1, 1, 0 and zero later riders, refutes the reserve rule. Reopening archives the earlier generation and makes K1–K5 part of the next learning set. The new proposal is `Reserve >= 1 and Crew >= 2`. K5 witnesses why the crew term is necessary. L3 witnesses why the reserve term remains necessary. T1 is a failure, T2 a success and T3 a further failure. Two-sided support first returns at T2.

Examine `generations` for archived evidence, rules, checks and previously licensed wordings. Numeric proposal IDs such as P1 are local to a generation. Follow the actual expression as well as its ID. The history labels `licensed`, `suspended`, `revised` and `unchanged` compare the passing wordings immediately before and after an event. A changed proposal can pass through suspension and subsequent licensing.

In the unmodified ferry model every move with sufficient reserve already has enough crew. Both generations therefore admit the same 144 of 189 five-day routes from Ready. The extra term changes predictions about T1 while leaving operating advice unchanged there. The `fatigue` example gives the Express move from Ready a low crew reading and a destination of Closed. Of the 99 five-day routes from Ready in this changed model, 32 satisfy the revised guard. Its opening recommendation is Steady, even though Express remains immediately desirable. Both the move description and its consequence were changed in that experiment. It does not isolate a causal effect of crew levels.

## Construct a shared purpose

The community considers plans in the current transition model. Each party selects one distinct score column. Column 0 means the target. Columns 1 onward follow the ledger's feature order. `community.metrics` lists two to five such indices, `community.floors` gives one integer minimum for each, and `community.guarded` controls whether to restrict consideration to complete routes accepted by the licensed guard. A horizon change leaves the numerical demands untouched. Reconsider whether they are appropriate for the new duration.

With guarded scope and no licensed rule, `joint` is null. This means no guarded negotiation ran. For an explicitly unguarded comparison, set `community.guarded` to false. A computed `joint.status` of `incompatible` means the plans were examined and the joint demands were infeasible.

The default community uses totals for Riders, Cargo and Crew, in that order. The floors are 28, 15 and 16. Of 144 guarded plans, 20 meet the floors. Two distinct proposals remain after eliminating dominated plans.

| Plan | Rider total | Cargo total | Crew total | Gains over floors |
|---|---:|---:|---:|---|
| R081 | 32 | 17 | 18 | 4, 2, 2 |
| R082 | 30 | 20 | 20 | 2, 5, 4 |

Each proposal improves strictly on all three floors. One offers more rides. The other offers more cargo and crew points. The calculation returns both. Choosing between them would require an additional decision principle. The supplied floors already express value judgements.

### Direct negotiation API

`J.run({agents, plans})` can also be used without the ferry model. Give two to five agents with `id` and `floor`, plus one to 512 plans with `id` and a `pay` vector in agent order. Scores and floors are integers between −10000 and 10000. Names can have up to 32 characters with the same leading-letter convention. `J.parse` checks inputs and `J.verify` recomputes the report.

* `ideals` lists every agent's own optimum, preserving ties. `unanimous` lists plans that simultaneously reach all those optima.
* A plan dominates another if it is at least as good for everyone and strictly better for someone. `frontier` retains the undominated plans. `dominated` names a witness for each removal.
* `feasible` lists plans meeting all floors. `accepted` intersects feasibility with the frontier. The calculation uses no sum across people and imposes no ranking on incomparable outcomes.
* `purposes` groups accepted plans having identical guarantee vectors. Their `gains` are the differences from the requested floors. `strict` requires positive gains for every party.
* With no feasible plan, `conflicts` identifies every inclusion-minimal group of incompatible demands. Each witness names an omitted member and a plan satisfying the other members of that group. Demands outside the group may remain unresolved.

The result can be `unanimous`, `unique`, `plural` or `incompatible`. A unique proposal can have multiple realisations. Infeasible demands can exclude even a plan that gives everyone their individual optimum. The `conflict` preset exposes a disagreement between the rider and cargo demands alone. Compatibility conditional on reported scores and floors cannot certify fairness, consent or the legitimacy of those demands.

## Bring in an earlier investigation

`P.from21(audit, prior, world, floors)` replays a 0.21 Significance audit and treats its goals as parties, actions as plans and the scores for one selected world as the plan vectors. Two to five goals are required. The world must remain possible under the public evidence. A null world selects the first compatible world. A null set of floors uses the lowest attainable score of each party. These defaults provide a comparison point. Actual agents have not been asked to accept them.

The import preserves the earlier specification in `forum.origin`. Replacing an import removes earlier forum-specific events and retains the other steps. `F.from21(prior, world, floors)` performs the comparison directly. `F.run({origin, world, floors})` regenerates it from a prior input. `F.verify` checks the result.

In W10 the courier wants East and the archivist wants West. With floors of one each, neither route works for both. In W11, East reaches both ideals. This comparison conditions on a named world. It does not grant the listener an observation about the actual bridge.

## Read the linguistic and geometric forms

`G.write(ledger)` returns `text` and `svg`. The declaration begins with a `features` line in column order, then a line such as `target Riders floor 4`. Rows give the phase, record name, measurements, an arrow and the later value. For example, `check K1 1 1 2 -> 5` records the first later observation. Use single spaces and canonical decimal integers.

The SVG places a circle beside each learning record and a diamond beside each check. A common scale controls the bar lengths for all measurements and later results. The footer marker selects a full-bar value of 1, 2, 5, 10, 20, 50 or 100. A full bar spans 90 drawing units. The vertical mark over each later bar denotes the floor. A value exactly at that mark qualifies.

`G.readText` accepts up to 8,192 characters. `G.readSVG` accepts up to 500,000 and checks the entire canonical drawing, including labels. `G.key(ledger)` returns only the ordered feature names, target name and record IDs. With this dictionary, `G.readGeometry(svg, key)` can recover the phases and all measurements even after every text element is removed. `G.size(ledger)` supplies the drawing dimensions. This exact geometric reader requires canonical SVG coordinates. It does not perform optical recognition of screenshots or arbitrary drawings.

`P.read(source)` recognises either form. `P.fromSign(source)` starts a new investigation with the evidence alone. The history, transition model, earlier generations, chosen horizon, personal commitments, community demands and forum are outside the ledger's grammar. Save the complete audit for those parts.

## Verify the result and its limits

`P.replay(audit)` accepts the audit object or its JSON string, rebuilds it from the starting inputs and events, and checks equality with the supplied results. Keep the field order used by the exporter. `P.run(spec)` computes a fresh report from a specification without making an assertion about an earlier calculation. `D.verify`, `J.verify` and `F.verify` support narrower checks.

Replay detects a changed claim that no longer follows from the recorded premises. It cannot authenticate a source, establish the independence of observations, prove that the model is causal or decide whose objectives ought to take precedence. The search can give evidence for preserving an overlooked condition under a prior commitment. It cannot derive that commitment from the measurements alone.

The separate volunteer materials in `study` explore how readers evaluate a proposed rule against earlier and later records. Read `exercise22.md` before distributing `Purpose-study.html`. The blank response template and scripted software checks contain no human performance data.
