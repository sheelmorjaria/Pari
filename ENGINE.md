# Pari 0.6 engine reference

The offline workbench and the CommonJS module share a solver. The module returns facts, evidence and model states. The workbench draws them. All paths below start at the extracted kit folder. For the optional automated checks, run `node engine/test.js` there with a recent version of Node.js. Each JavaScript example can run independently.

## Follow a quantity through two actions

```js
const { Pari } = require('./engine/pari.js')
const { readFileSync } = require('node:fs')
let source = readFileSync('models/workshop.txt', 'utf8')
for (const step of [0, 1, 2]) {
  const model = Pari.solve(source)
  const stock = model.values.find(v => v.name === 'Stock')
  const supply = Pari.status(model, 'Store', 'canSupply', 'Bolts')
  const ready = Pari.status(model, 'Repair', 'readyAt', 'Store')
  const [binding] = Pari.matches(model, 'issueBatch')
  console.log(step, stock.display, stock.unit, supply, ready)
  if (binding) source = Pari.transition(source, 'issueBatch', binding).source
}
```

| Step | Stock in bolts | Store canSupply Bolts | Repair readyAt Store | Another issue available |
|---|---:|---|---|---|
| Opening | 12 | yes | yes | Yes |
| First issue | 7 | yes | yes | Yes |
| Second issue | 2 | no | unknown | No |

The test supplies a denial when stock falls below five. The readiness rule has no negative conclusion. Losing its supply premise leaves readiness unresolved.

## A complete model

Paste these lines into a fresh board. An action consumes one order's quantity and withdraws the order. Change the quantity to 10 and solve again to see the action become unavailable.

```text
# pack shop-demo@0.6
type Shop box
type Order diamond
object Pier Shop
object Kit Order
relation pending Shop Order solid
relation enough Shop Order dashed
relation ready Shop Order double
tell Pier pending Kit
value Stock number 9 item
value Quantity number 5 item
calc Balance subtract Stock Quantity
test stockCheck: Stock ge Quantity -> Pier enough Kit
rule release: ?s pending ?o & ?s enough ?o -> ?s ready ?o
action fulfil: ?s ready ?o & ?s pending ?o -> set Stock Balance & remove ?s pending ?o
ask Pier enough Kit
want Pier ready Kit
```

### Objects, evidence and inference

- Use one declaration per line. A `#` begins a comment. Reserve lines beginning with `# pack` for release identity. Identifiers are case-sensitive, start with an ASCII letter and have at most 28 letters, digits or underscores. Prefix variables with `?`.
- A type has a shape and optionally one parent, as in `type Member diamond extends Reader`. The supported shapes are `circle`, `box`, `diamond`, `hexagon`, `triangle` and `capsule`. An object has one declared type and inherits its ancestors.
- A relation has a source type, target type and stroke (`solid`, `dashed` or `double`). It connects two objects in order. For more participants, make an event object and link each participant to it with a role. See `models/event-roles.txt`.
- `tell` and `deny` supply separate signs. `ask` and `want` record questions and goals without adding evidence. The four status strings are `yes` for positive evidence only, `no` for negative only, `both` for a conflict and `unknown` for neither.
- In a rule or action, `&` requires every premise under the same assignment. A leading `!` matches a denial. Missing evidence cannot satisfy that premise. The filter `?x != ?y` requires different objects. Bind variables in relation premises before using them in filters, conclusions or edits.
- A rule adds one signed consequence. The engine repeats inference until no new signed links appear. Each side of a conflict can support matching rules. The solver never invents objects or generalises from examples.

Workshop's `releaseBatch` illustrates the free pattern builder. It combines three relation premises. Enter the following as a replacement for the existing rule if reconstructing it by hand.

```text
rule releaseBatch: ?j needsPart ?i & ?j approvedAt ?s & ?s canSupply ?i -> ?j readyAt ?s
```

## Numeric state

Each input or calculation has one named value per model. An action variable ranges over objects. It cannot select an input name dynamically. For two independent inventories, give each its own inputs and tests.

### Arithmetic, units and time

| Expression | Meaning and restrictions |
|---|---|
| `value Price number 12.50 GBP` | Numbers may carry one optional, case-sensitive unit identifier. |
| `value Share number 1/3` | Exact fraction with an integer numerator and positive integer denominator. |
| `calc Total add A B`, `calc Left subtract A B` | Two numbers with the same unit, including two unitless numbers, or two durations. |
| `calc Total multiply A B` | At least one operand must be a unitless number. The other may be a number or duration. |
| `calc Rate divide A B` | Divide by a unitless scalar to retain the numerator's unit. Matching units cancel. Two durations give a number. Zero divisors fail. |
| `value Depart instant 2026-12-31T23:50Z` | UTC instant at minute precision. A fixed offset from −14:00 to +14:00 can replace Z. |
| `value Wait duration 35` | Duration in minutes. A duration and a number labelled `min` are different kinds. |
| `calc Travel elapsed Depart Arrive` | Signed end minus start after conversion to UTC. Check the lower bound as well as the deadline when times may be reversed. |
| `calc Later shift Depart Wait` | Add a whole number of minutes to an instant. Negative shifts are permitted. |

Unit checks use exact labels. Convert quantities such as kilograms and grams before combining them. The engine has no compound-unit algebra, named time zones or daylight-saving calendar. UTC years range from 0001 to 9999, including after offset conversion and shifts. In `models/time.txt`, arrival at `2027-01-01T01:25+01:00` is 00:25 UTC. The delay action changes the original 35-minute journey to 45 minutes.

Decimal literals allow 96 digits. Fraction literals allow 256 digits in each component. Calculations reduce exact fractions and enforce 256 digits each for the resulting numerator and denominator. Use an entry's `display` for readers, `token` for an exact reloadable literal and `text` for its full declaration. Missing inputs, cycles, invalid kinds and out-of-range results reject the model.

### Tests and disagreement

`lt`, `le`, `eq`, `ne`, `ge` and `gt` compare named values of compatible kind and unit. Each test names a positive link between fixed objects. The result controls the evidence supplied by that test.

| Form | True | False |
|---|---|---|
| `test basic: Score ge Minimum -> Unit passes Inspection` | Supports | Denies |
| `test strict: Score ge Preferred -> support Unit passes Inspection` | Supports | Adds no evidence |

The engine reports repeated test targets in `model.warnings`, including when two tests produce opposite signs. Inspect `model.tests` for each comparison's `passed`, `supportOnly`, `emitted` and `explanation`. Other sources of evidence still count. A silent test cannot remove a separate denial.

```js
const { Pari, Conflict6 } = require('./engine/pari.js')
const signed = Conflict6.source
const quiet = signed.replace('Preferred -> Unit', 'Preferred -> support Unit')
for (const text of [signed, quiet]) {
  const m = Pari.solve(text)
  console.log(Pari.status(m, 'Unit', 'passes', 'Inspection'), m.warnings)
}
```

The score is 8. Thresholds 7 and 9 initially yield `both`. Making the strict test support-only yields `yes`. The repeated-target warning remains.

### Probability

Use values in the closed interval from zero to one. `value RainChance probability 0.80` is an input. The Probability bands action `revise` changes the input to 0.35 and separately updates the stated band. The cutoff test then denies `Rain meetsCutoff Likely`.

| Calculation after `calc Result` | Interpretation |
|---|---|
| `complement A` | One minus P(A). |
| `independentBoth A B` | Probability of both under independence. |
| `independentEither A B` | Probability of at least one under independence. |
| `disjointEither A B` | Sum for mutually exclusive events. A sum above one fails. |
| `joint A BgivenA` | P(A) times a supplied P(B given A). |
| `conditional Both A` | P(A and B) divided by P(A). The denominator must be positive and at least the joint probability. |
| `bothLower A B` | Smallest possible intersection, max(0, P(A) + P(B) − 1). |
| `bothUpper A B` | Largest possible intersection, min(P(A), P(B)). |

With marginals 0.90 and 0.80, the joint probability lies between 0.70 and 0.80. A 0.75 target is undecided from those inputs alone. Assuming independence gives 0.72. The author supplies the assumptions and probabilities. The solver does not estimate them from observed facts. A failed threshold test concerns the threshold, with no assertion that an event failed to occur.

## Actions and stories

An action may combine `add`, `remove` and `set`. Removal needs a stated sign. Addition needs a sign absent from the statements, even if already derived. A test result can change when its input changes. It cannot be withdrawn as a statement.

`set Stock NextStock` copies the current result of NextStock to the literal input Stock. The kind and unit must agree. Every effect reads the same original snapshot, so `set A B & set B A` swaps the inputs. Each target can be written once. An assignment-only action must change at least one input. Every transition rechecks the binding, applies all effects together and solves the new source. If the new state is invalid, the caller retains the old one.

```js
const { Stories, stockStory6 } = require('./engine/pari.js')
const story = Stories.parse(stockStory6)
for (const scene of story.scenes) {
  const stock = scene.m.values.find(v => v.name === 'Stock')
  console.log(scene.title, stock.display, scene.changes.map(c => c.after.name))
}
```

Use an optional first line `story Title`, the shared declarations, then one or more `scene Name | Caption` headings. A scene may contain a single action command such as `run issueBatch ?j=Repair ?s=Store`. Alternatively, change existing literal inputs using complete `value` lines and add or withdraw statements, questions or goals. For example, `withdraw tell Pier pending Kit` removes a stated link. Keep input kinds and units fixed. Each scene inherits the previous model. Read `scene.src` for the resulting source and `scene.m` for its solved model. The limit is 32 scenes.

## Pack identity and mapping

A line such as `# pack workshop@0.6` identifies a contributing release. Use a distinct ID for an independent vocabulary. A merge keeps contributor headers even when declarations duplicate existing ones. Incompatible versions of the same ID are rejected before mapping. A matching header does not guarantee compatible declarations or meanings.

`Packs.identify(text)` returns `packs` and `warnings`. It recognises standard 0.4 and 0.5 text by content. Where the Parcel delivery declarations cannot distinguish those releases, the combined marker `0.4+0.5` is compatible with either. Unrecognised unversioned text can still be imported with a warning. Review that text manually. To retain two isolated copies use `Packs.prefix(base, incoming, 'Old')` and merge its result into the base.

### Try an explicit correspondence

```js
const { Pari, Packs, Bridges, catalogue } = require('./engine/pari.js')
for (const example of Bridges) {
  const board = catalogue.find(p => p.id === example.base).source
  const before = Packs.merge(board, example.source)
  const after = Packs.merge(board, example.source, { map: example.map })
  const key = example.claim.split(' ')
  console.log(example.claim, Pari.status(before.model, ...key),
    Pari.status(after.model, ...key), after.mapping)
}
```

All three conclusions change from `unknown` to `yes`. The dispatch map alone contains these four rows.

```text
type Package -> Parcel
type Hub -> Depot
object Harbour -> Park
relation waitsAt -> at
```

- A plain target must exist in the board's namespace. To introduce a new term explicitly write `type Hub -> new Landing`. Unmapped names still import normally. A spelling error in a plain target fails when the target is absent.
- A map applies once, simultaneously, to a complete incoming pack. Supported kinds are `type`, `object`, `relation`, `rule`, `action`, `value` and `test`. Calculations share the value namespace. Two incoming terms of one kind cannot collapse into one. Parent types, object types and relation endpoints must agree after alignment. An explicit correspondence may adopt the board's glyph or stroke.
- A map expresses the author's judgement. Matching type signatures alone cannot establish synonymy. In particular, equating a rental with holding an item is a decision made by the Hire register example.
- `Packs.merge` keeps the first structurally matching rule or action. Variable renaming must be consistent, premise and effect order may vary, and inequality is symmetric. Signs, constants, multiplicity, operation, direction and assignment names matter. A different pattern using an occupied name fails. Use the surviving action name and its variable names when replaying a story.

## Earlier greenhouse settings

```js
const { Greenhouse, Pari } = require('./engine/pari.js')
const run = Greenhouse.convert(Greenhouse.initial())
console.table(run.states)
const [binding] = Pari.matches(run.model, 'useOn')
const switched = Pari.transition(run.source, 'useOn', binding)
console.log(Pari.status(switched.model, 'Ada', 'meetsGoal', 'Wet')) // yes
```

Pass the ten-line 0.2 greenhouse description to `Greenhouse.convert`. The converter evaluates eight weighted histories for each of the three pump policies, then applies the conditioning event under each policy. With the default inputs the wet probabilities are 3/4 for automatic, 7/8 for on and 3/8 for off. The target is 80%.

The folded lower bound counts the mass of groups where every retained history meets the goal. The upper bound counts groups where any retained history meets it. Zero-weight histories can affect a group's classification. These bounds describe information lost through grouping. They are separate from the two-event bounds in Numbers.

The converter returns `input`, `states`, `selected`, `source` and `model`. The generated model switches among precomputed policies. Reconvert after changing the mechanism inputs, masses, conditioning event or grouping. An inapplicable setup or zero conditioning mass makes the probability undefined. If the selected policy is undefined the generated model omits tests and switching actions. Select a defined policy in the original settings and convert again. This finite model provides no general causal operator for arbitrary packs.

## API and limits

| Call | Result |
|---|---|
| `Pari.solve(text)` | Validated model or an error. Inspect `facts`, `values`, `tests`, `queries` and `warnings`. Each signed fact stores a statement line or a proof. A single stored proof can be one of several possible justifications. |
| `Pari.status(m, a, r, b)` | Evidence lookup. Include an `ask` declaration in the input to validate names and endpoint types. |
| `Pari.canonical(m)` | Reloadable source with pack headers and direct evidence. Most comments and formatting are omitted. |
| `Pari.matches(m, name)` | Eligible variable bindings. A fully specified action may match with an empty object. |
| `Pari.transition(text, name, binding)` | New `source` and `model` for one explicit action. |
| `Packs.merge(base, incoming, options)` | `source`, `model`, `added`, `skipped`, `equivalent`, `equivalentActions`, `mapping`, `packs` and `warnings`. Without a map, a fragment can refer to board declarations. |
| `Packs.extract(m, mode)` | `full` preserves evidence. `vocabulary` retains declarations including tests. `schema` omits objects and tests, requires variable-only object patterns and keeps the numeric dependencies of assignments. |
| `Mapping.parse(text)`, `Mapping.print(rows)` | Read or write correspondence rows. `Mapping.align(base, incoming, rows)` returns rewritten text and a log. |
| `Recipes.list`, `Recipes.line(m, id, name, relations)` | Template metadata and generated rule text. Solve the resulting program to check it. |
| `Equivalent.coverage(m)`, `Equivalent.same(a, b)` | Template matches by rule and structural comparison of two rules or two actions. |

Inspect `Pari.limits` and `Numeric.limits` for the configured budgets. A model allows 64 types, 128 objects, 128 relations, 128 rules, 128 actions, 256 numeric declarations, 128 tests and 256 queries. Rule and action bodies allow eight clauses. Actions allow eight effects. The cap is 2,048 stated links and 4,096 total signed links. Matching has a separate work budget, so dense joins can hit a limit even in a small model.
