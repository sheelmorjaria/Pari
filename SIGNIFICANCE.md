# Pari 0.21 · Meaning and significance

Suppose a guide says that the east bridge is fast. A courier carrying an urgent parcel can act on that information. An archivist protecting papers from rain can still be unsure which way to go. What does the guide need to say next?

Pari gives both travellers the same descriptions, actions and consequences. Each traveller assigns a score to each consequence. A question matters for a decision to the extent that the answers allow better choices, after accounting for the cost of asking. A second test asks whether a particular message actually resolves the listener’s inquiry. These tests can disagree.

## Reproduce the investigation

Open Pari-0.22.html locally for the workbench. For the programming interface use a recent Node.js release and run the following from the extracted kit directory. All modules come from the included engine. Run `node engine/test.js` there to reproduce the software checks.

```js
const { Significance21: S, Scene21: C, Reason21: R, Value21: V, Sign21: G, Understand20: U } = require('./engine/pari.js');
const assert = require('node:assert/strict');

const d = S.run(S.sample('bridges'));
const active = z => z.agents.find(a => a.id === z.goal);
const courier = active(d);
assert.equal(courier.reply.status, 'answered');
assert.equal(courier.decision.policy.ask, 'EastFast');
assert.equal(courier.decision.gain / courier.decision.weight, 5);

const archive = S.step(d, {kind:'goal', goal:'Archivist'});
assert.deepEqual(archive.worlds, d.worlds);
assert.equal(active(archive).reply.status, 'off-topic');
assert.equal(active(archive).decision.policy.ask, 'EastDry');
const heard = S.use(archive);
assert.deepEqual(heard.worlds, ['W10','W11']);
assert.deepEqual(heard.history.at(-1).emerged, ['Split']);
assert.equal(active(heard).decision.policy.ask, 'Split');
assert.equal(active(heard).decision.gain / active(heard).decision.weight, 4);

const repaired = S.use(archive, 'extra', 0);
assert.deepEqual(repaired.worlds, ['W10']);
assert.deepEqual(active(repaired).decision.best, ['West']);
assert.deepEqual(S.replay(JSON.stringify(repaired)), repaired);

const experience = S.step(d, {kind:'experience', action:'East', outcome:'FastWet'});
assert.deepEqual(experience.worlds, ['W10']);
const conflict = S.step(experience, {kind:'see', feature:'EastDry', bit:1});
assert.equal(conflict.core.length, 2);
assert.equal(active(conflict).decision, null);

const observed = S.edit(d, {demos:[...d.input.demos, {world:'W10', action:'West'}]});
assert.deepEqual(observed.purpose.compatible, ['Archivist']);
assert.deepEqual(courier.learning.definitions.map(x => x.status), ['survived','refuted']);

const m = courier.decision.input;
const noWords = d.forms.svg.replace(/<text\b[^>]*>[^<]*<\/text>/g, '');
assert.deepEqual(G.readGeometry(noWords, G.key(m)), m);
assert.deepEqual(S.read(d.forms.text), m);
assert.deepEqual(active(S.fromSign(d.forms.svg)).decision.input, m);
assert.ok(V.verify(courier.decision));
assert.equal(V.partition(m, ['EastFast']).every(t => t.gap === 0), true);

const scene = C.example('bridges');
scene.goals.push({id:'AnyRoute', scores:[1,1,1,1]});
const custom = S.run({...S.start(scene), start:'AnyRoute'});
assert.deepEqual(active(custom).decision.sets, [[]]);
assert.equal(active(custom).decision.policy.ask, null);
assert.equal(R.purpose(scene, []).compatible.length, 3);

const prior = U.run(U.sample());
const relay = S.from20(prior);
assert.equal(active(relay).decision.weight, prior.fit.n);
console.log(heard.history.at(-1).emerged, active(repaired).decision.best, relay.worlds);
```

The last line reports the newly useful question, the action after the repaired message, and the grouped circuit possibilities from the earlier workbench.

## Read the bridge experiment

Every row has weight one. EastFast and EastDry describe the east bridge. Split is one exactly when those two answers differ. West has the opposite speed and dryness in this scene. The two goals share the entire table.

| World | EastFast | EastDry | Split | East gives | West gives | Courier chooses | Archivist chooses |
|---|---:|---:|---:|---|---|---|---|
| W00 | 0 | 0 | 0 | SlowWet | FastDry | West | West |
| W01 | 0 | 1 | 1 | SlowDry | FastWet | West | East |
| W10 | 1 | 0 | 1 | FastWet | SlowDry | East | West |
| W11 | 1 | 1 | 0 | FastDry | SlowWet | East | East |

The courier earns 12 for a fast crossing and zero otherwise. The archivist earns 10 for a dry crossing and zero otherwise. EastFast and Split cost one each. EastDry costs two.

* **Before a message**, the courier can earn an average of 6 by choosing either route. Asking EastFast yields 12 less 1, an improvement of 5. The archivist can improve from 5 to 8 by asking EastDry.
* **After the guide says EastFast is one**, W10 and W11 remain. For the archivist, asking Split now gives the same decision as asking EastDry at a lower cost. The mean payoff rises from 5 to 9. Split had zero immediate gross value before the guide spoke.
* **With the answer Split is one**, W10 alone remains. The archivist can take West and the courier can take East. The change in the significance of Split came from narrowing the possible worlds. Its definition stayed fixed.

The two agents also illustrate why an observed action may reveal little about a purpose. Choosing East at W11 fits either objective. Observing West at W10 distinguishes the archivist within the supplied pair of goals.

## Construct an investigation

Use `S.sample(id)` for a starting specification and `S.run(input)` for its audit. The aliases in this reference match the example above. `C.modes` gives the example IDs and display names. `C.example(id)` supplies the underlying scene. `S.start(scene, depth, origin)` builds a fresh specification with a default depth of one and a null origin.

| Example ID | Question to investigate |
|---|---|
| `bridges` | How can one factual report help two listeners differently? |
| `signal` | Can two questions with zero individual gross value become useful together? |
| `cost` | Can the price of information make immediate action preferable? |
| `proxy` | Can an imperfect but cheap clue tie a decisive one in expected value? |
| `opaque` | Can the available vocabulary ever identify the right action? |
| `triad` | Is agreement on every pair of worlds enough for a common choice? |
| `orchard` | Which first observation leaves the best opportunities for a second one? |
| `relay` | Can disagreement over a circuit support a decision to defer? |

The kit’s significance directory contains starting inputs ending in .input.json, complete audits ending in .significance.json and a decisions.csv overview. Use `S.run` with a parsed starting input or `S.replay` with the contents of a full audit. For the sequence above compare the bridges, archivist, conditioned and experience files. The conflict file adds a contradictory observation. The separate harvest file demonstrates evidence from the outcome of an action. The identified case uses East at W10 to isolate the courier, complementing the West demonstration in the code.

### Supply the world and the goals

`C.parse(scene)` validates and copies a scene. Use exactly the declared fields. Each identifier begins with an ASCII letter, continues with letters, digits, underscore or hyphen and contains at most 24 characters. Keep IDs unique within each category. Order matters wherever a vector refers to a declared list.

| Scene field | Required content |
|---|---|
| `id` | A scene identifier |
| `features` | One to eight records with `id` and integer `cost` from 0 to 1000 |
| `actions` | Two to six action IDs |
| `outcomes` | One to 192 distinct consequence IDs |
| `worlds` | One to 32 records with `id`, integer `weight` from 1 to 1000, `bits` in feature order, and `results` in action order |
| `goals` | One to six records with `id` and an integer `scores` vector in outcome order, each entry from −10000 to 10000 |

A bit string has one zero or one per feature. Each entry of `results` names the outcome of taking the corresponding action in that world. Different worlds may share the same bits. This allows the engine to discover that its vocabulary fails to distinguish cases that require different actions.

To extend the experiment, append a feature with a new cost and append a matching bit to every world. To add an action, append its name and one outcome per world. A new outcome also needs a score under every goal. An additional goal leaves the world table untouched. The code above adds an indifferent traveller and demonstrates that no distinction is needed to choose successfully for that traveller.

### Separate the evidence streams

| Field of the investigation | Role |
|---|---|
| `scene`, `origin` | The common model and optional earlier circuit input |
| `start`, `depth`, `steps` | Starting goal ID, question horizon from zero to four, and up to 24 ordered evidence or goal events |
| `report` | A speaker’s designated case, factual message and the listener’s inquiry |
| `seen` | Distinct world IDs available for learning a rule |
| `demos` | Up to 32 informed choices used to infer possible goals |

Only the live worlds, objective and horizon enter the public decision. Selecting the speaker’s case gives no hint to that search. The learning split and demonstrations are independent of the public trace. Learning and motive inference use the full scene even after a public observation removes some worlds. Sharing a claim requires an explicit operation.

`S.edit(audit, delta)` accepts a single replacement field among `start`, `depth`, `steps`, `report`, `seen` and `demos`. Changing `start` recomputes the full trace with a different starting goal. Use `S.step(audit, event)` to change goal partway through the trace instead. Build a fresh specification for a revised scene.

## Trace observations, actions and goals

`C.events(scene)` lists permitted events. The event kind `see` takes a feature ID and numeric bit. The kind `experience` takes an action and an observed outcome name. The kind `goal` takes a new goal ID. A result must be possible for that action somewhere in the original scene.

`C.trace(scene, start, depth, steps)` applies each event in order. Observations and experiences retain precisely the rows consistent with the supplied evidence. A goal change preserves the rows and changes their evaluation. The trace treats the underlying world as fixed throughout. It does not model evolving physical states, observation error or a running budget. Each step plans afresh with the same horizon. The cost of information received as evidence is treated as past expenditure.

The audit records `worlds`, `goal`, `history` and `core`. Each history row gives the event, before and after summaries and `emerged`. A feature enters this list when its immediate gross improvement changes from zero to positive. Check the net value before paying for it. To compare means across steps, divide each total by the weight at that step.

If no world survives, the decision and forms become null. The core gives one inclusion-minimal conflicting subset of the observations and experiences. Removing any member of this subset restores compatibility within that subset. More than one conflicting subset can exist. Edit the earlier evidence to investigate alternatives.

## Decide which question to ask

`C.project(scene, goalId, rows, depth)` replaces each outcome by the score that the chosen goal assigns to it. A decision frame contains `features`, `actions`, `depth` and `worlds`. Each world now has `pay` in action order in place of `results`. Use validated scenes and rows from those scenes. `V.parse(frame)` checks the frame and `V.run(frame)` returns the complete analysis. In a full audit, inspect each entry of `agents` for its `id`, `decision`, `meanings`, `reply` and `learning`.

### Exact weighted totals

For a set of possible worlds, the total for one action is the sum of each world's weight times its payoff for that action. `weight` is the sum of the weights. Dividing a reported utility total by `weight` gives its mean. This convention keeps the search in integer arithmetic. The weights express modelling choices. Circuit counts and supplied frequencies need their own justification before use as probabilities.

| Result | Interpretation |
|---|---|
| `totals`, `base`, `best` | The action totals, their maximum and every action attaining it |
| `perfect`, `gap` | Total with the best action chosen separately in each world before costs, and its advantage over the best fixed action |
| `value`, `gain` | Total attainable by optimal questioning and action after costs, and its improvement over `base` |
| `policy` | A decision tree. A null `ask` means stop and use one of the node’s `best` actions. For an internal node, the two children correspond to bits zero and one. |

For every informative feature, split the live rows by the answer. Sum the best attainable totals in the two branches with one fewer question allowed. Subtract the feature’s unit cost multiplied by the weight at this node. Compare every such proposal with the best fixed action. Stopping wins an exact tie with asking. Tied improvements use feature declaration order. The tree follows a single optimal policy. The list of questions can reveal equally valuable alternatives.

A row of `questions` records the feature ID, whether both answers remain possible in `split`, and the branches with their weights, fixed actions and attainable totals. The unit price is in `input.features`. The question row’s `cost` is its weight-scaled price.

* `gross` measures the gain from obtaining this answer for free and acting immediately.
* `net` deducts the scaled price from `gross`.
* `follow` measures the extra value of optimising subsequent questions, including their costs.
* `gain` adds `net` and `follow`. A negative value means this first question is worse than stopping.

At depth zero the table still gives one-question diagnostics. The actual policy stops. Constant features have no useful split. Among features that split, the list is ordered by decreasing gain.

In `signal`, the Parity agent has a fixed mean of 5. North alone and South alone each have zero gross value. Asking both reveals whether the two bits match. At a price of one each, that plan yields a mean of 8. In `orchard`, Rain gives the largest immediate gain for Quality, yet Wind is the better first question when two are permitted.

### Test whether a distinction is sufficient

`V.partition(frame, names)` groups worlds by the selected feature values in the order supplied. Each group reports its world IDs, answer bits and decision totals. A gap of zero means at least one common action is optimal throughout that group. With positive weights, any choice that sacrifices value in even one world falls short of the perfect total.

`decision.sets` contains all inclusion-minimal feature sets yielding a common optimum in every group. This structural test ignores question prices and depth. An empty set inside the result, `[[]]`, means no question is necessary. An empty list, `[]`, means even all features together fail. In that case `witness` lists worlds with identical bits and incompatible best actions.

In `triad`, the three winner sets are B and C, A and C, and A and B. Each pair overlaps, yet there is no common winner for all three worlds. This is why the solver tests the whole intersection.

## Compare meanings and communicate reasons

`R.classes(scene, rows, goal)` uses the goal record. Its partitions group worlds separately by description bits, named outcomes, payoff differences relative to the first action and the complete set of best actions. Compare the groups to see which distinctions disappear when a listener cares only about a decision. Different descriptions may produce the same outcome. Conversely the same description can hide differing consequences.

The audit’s `links` compare each pair of agents using best actions in each live world. `agree` records identical winner sets, `overlap` records different sets with a shared action and `disagree` records disjoint sets. These comparisons need no assumption that the two agents’ score units are interchangeable.

### Check the answer against the listener’s purpose

A report supplies a world ID in `world`, a feature ID in `literal`, a list of unique `id` and `bit` claims, a `kind`, and distinct `action` and `rival` IDs. The literal is the explicit question. The kind encodes the underlying reason for asking it. The investigator supplies both. Pari can also infer candidate goals from demonstrations as described below.

`R.response(scene, rows, goal, report)` checks claims against the focus world. Use the original row objects from the same scene, for example `scene.worlds` or the rows returned by `C.trace`. The listener’s channel contains all live worlds compatible with the claims. The answer is valid if the focus remains live, every claim is true there and the channel is nonempty.

| Inquiry kind | Requirement across compatible worlds |
|---|---|
| `choice` | At least one action is optimal in every compatible world. Other tied winners may vary. |
| `result` | The named outcome of the selected action is fixed. |
| `contrast` | The first action beats, ties or loses to the rival in the same way throughout. |
| `account` | Both named outcomes are fixed and their comparison is settled. |

The literal passes if the channel fixes the answer to the explicit feature question. Inspect `root` before the message and `now` after it. A valid message can answer the literal yet fail the purpose. This receives `off-topic` status when the purpose was previously open. The other statuses are `outside`, `false`, `already`, `answered` and `incomplete`.

`details` compares all four inquiries. A single opposing world can witness a failure, while the three-way tie example requires a larger set. For an unresolved request, `block` preserves the focus and a reduced group of compatible cases that still defeat it. A fixed account explains the comparison through the recorded consequences and scores. Causal evidence about why a bridge is wet would require a richer model.

`supports` lists minimal sets of true facts sufficient from the original live rows. `extra` lists minimal additions to a valid message. The search tries the speaker’s actual bit values, suppresses supersets of existing solutions and orders solutions by total question cost, then length and feature mask. An empty facts list means the request is already settled. An empty solutions list means there is no such description under the available conditions.

Use `S.use(audit)` to accept the current valid claims, `S.use(audit, 'extra', i)` to add the selected repair with those claims, or `S.use(audit, 'supports', i)` to accept an independent sufficient set for the active goal. Indices start at zero. A support can replace an inaccurate message. False claims cannot be applied as evidence. Each accepted fact creates a public observation. At least one fact must be supplied.

## Learn from earlier cases

`R.induction(scene, goal, seen, action)` asks when the action is among the best, including ties. The full audit uses the report’s selected action. Only the cases named by `seen` enter discovery. Their feature bits, consequences, payoffs and binary labels appear in `tags`.

The learner requires both successful and unsuccessful examples. If the same full description already has opposite labels, `collision` identifies two contradictory examples. Otherwise the search keeps every minimal subset of features whose observed answer patterns determine the training labels. Each definition records its features, cost and the observed patterns labelled `ones` or `zeros`. It makes no guess for an unseen pattern.

All remaining worlds provide checks. A wrong prediction gives `refuted`. With no wrong prediction, an unrecognised pattern gives `partial`. Correct predictions covering all available checks give `survived`. A definition with no remaining checks is `untested`. Individual predictions include the expected and actual label. Edit `seen` to move cases into training and repeat the investigation. Keep the earlier audit if the new evidence influenced the revision.

On the opening two examples, EastFast and EastDry predict the same East choices for both travellers. The withheld examples separate them. Only EastFast survives for the courier and only EastDry survives for the archivist. This exercise discovers useful descriptions of optimal behaviour under the given goals. The labels come from the model’s outcome and score tables.

## Infer possible purposes

`R.purpose(scene, demos)` assumes an agent knows its world and chooses an optimal action under one fixed candidate goal. Each demonstration supplies a world and action ID. The engine retains every goal for which the observed action is among the winners. `evidence` records the candidates after each demonstration. An empty `compatible` list challenges the proposed goals or the assumptions about the actor.

The returned `contexts` rank worlds by how many pairs of remaining goals have disjoint winners, then by how many have different winner sets. Pairs in `forced` must choose differently. Pairs in `possible` have different winner sets and include forced pairs. Pairs in `indistinguishable` have identical winner sets in every supplied world. Unobserved worlds, limited knowledge, changing goals and selection among ties can all affect what behaviour reveals.

## Read the two forms and preserve origins

`G.write(frame)` returns canonical `text` and `svg`. A declaration begins with `depth`, one `ask` line per feature and its cost, and an `acts` line listing the actions. Each `world` line gives its ID, weight, feature bits and payoff vector. Use single spaces and ordinary integer notation. `G.readText` accepts up to 8,192 characters. `G.readSVG` accepts up to 500,000 and checks the entire canonical drawing, including labels.

The bridge map is a scene illustration. `Map21.draw(bits)` assumes a three-bit bridge case obeying the opening example’s speed, dryness and Split relation. For other scenes or to exchange a numerical decision use the decision frame.

A filled header position counts one available question. Each row represents a world. A circle gives one and a square gives zero. A blue bar measures weight. Question costs and action payoffs share the other scale. A payoff extends left from zero for a loss and right for a gain. The two footer markers independently select a full bar value from 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000 and 10000. Weight and price bars span 60 drawing units at full scale. A full signed payoff uses 50 units in either direction.

`G.key(frame)` gives the ordered world, feature and action names. `G.readGeometry(svg, key)` can recover the numerical frame after all text elements are removed, using the same key. It validates the recovered geometry against a fresh rendering. `G.size(frame)` returns width and height. Geometric recovery uses precise SVG coordinates. A screenshot, an arbitrary hand drawing or visually rescaled coordinates are outside this grammar.

`S.read(source)` recognises either canonical form. `S.fromSign(source)` creates a fresh one-goal investigation from that frame. `C.fromFrame(frame)` gives every distinct score a generated outcome name. Original outcome distinctions with the same score, earlier goals, demonstrations and history cannot be reconstructed from this projection. Save the full audit when those distinctions matter.

`S.from20(audit)` replays an Understanding audit and passes its input to `C.fromCircuit`. For the selected AB it groups fitted circuits by the ordinary relay value, Y with the relay held at zero and Y with it held at one. Group weights count circuits. The selected intervention determines which Y answer is correct. The available actions are SayZero, SayOne and Defer. Accuracy scores a right answer at 10, a wrong one at 0 and delay at 4. Caution assigns −12 to a wrong answer. In the opening relay case the accuracy goal can tie the two guesses at a mean of 5. The cautious goal favours deferral at 4 before asking. Both can improve by testing the relay held off.

The earlier input stays in `origin`. Rebuilding an audit verifies that this input produces the recorded scene. Conflicting circuit evidence must be resolved before import. Circuit multiplicity supplies the weights. Empirical frequency estimates would require further evidence.

## What can be checked

`V.verify(decision)` returns whether recalculation reproduces the submitted decision. `S.replay(audit)` accepts a complete audit object or its JSON text, regenerates all results and throws on a mismatch. Keep the emitted field order for replay. `S.run(input)` performs a new calculation without comparing a prior output. The example code exercises the frame round trip, a message repair, a conflicting observation, an added objective and earlier circuit reuse.

Replay cannot establish the truth of the initial evidence, authenticate a speaker or determine whether a supplied objective deserves priority. The search is exhaustive only within the finite world, action and question lists and the chosen horizon. The shared vocabularies and score tables are starting commitments. Pari can demonstrate which of those distinctions are useful, redundant or insufficient for a given purpose. This leaves open how to discover new consequences or justify a goal outside the supplied language.

For a separate human study, see the study directory and exercise21.md. Its task asks readers to identify a useful question and act on the answer under a given objective. Scripted checks of the study software provide no participant responses or human comprehension measurement.

## A third traveller with mixed priorities

Open `significance/tradeoff.input.json` in the workbench. With a fixed total of 24 points the new Traveller values speed at 11 and dryness at 13. EastFast costs 2, EastDry costs 4 and Split costs 2. All four initial cases have weight one. The agent may ask one question.

| Policy | Expected score before asking costs | Cost | Expected score after costs | Gain over acting now |
| --- | ---: | ---: | ---: | ---: |
| Act immediately | 12 | 0 | 12 | 0 |
| Ask EastFast | 17.5 | 2 | 15.5 | 3.5 |
| Ask EastDry | 18.5 | 4 | 14.5 | 2.5 |
| Ask Split | 12 | 2 | 10 | −2 |

The listener should ask about speed, even though dryness is valued more. Learning about speed improves the expected choice enough to justify its lower price. But hearing “East is faster” still fails the strict explanation test. W10 and W11 require different actions for a traveller with these priorities. A good question can support a better decision on average while leaving open what to do in a specific case.

Run `node significance/priorities.js` to check `priorities.csv`. It contains 25 integer allocations from zero to 24 for speed, each tested at limits of zero, one and two questions. The complementary points always go to dryness. The program verifies 75 computed decisions against direct arithmetic.

With one question, the speed and dryness questions have equal net value at a split of 10 and 14 points. A single answer about speed first suffices to choose a best action in every remaining case at 12 and 12. At that boundary either action ties in W10. These are distinct thresholds for deciding what to ask and deciding what has been established.

The CSV records averages in the 24-point scale. The price of a question in this experiment is double the price in the opening scene. The columns for individual questions report one-step estimates even where the horizon forbids asking. A fixed scene may be edited in Record. To explore an unrelated price schedule, run the workbench with fresh inputs. The independent formulas in the script assume these particular prices and equally weighted worlds.
